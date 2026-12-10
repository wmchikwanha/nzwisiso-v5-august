import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { rejectAuditorOperation } from "../_shared/auditorAccess.ts";
import { AI_LAYER_LABEL, MHGAP_VERSION, RULES_ENGINE_VERSION, scrubDosages } from "../_shared/rulesEngine.ts";
import { NoActiveModelError, provenanceOf, resolveAIConfig, asUserContent } from "../_shared/aiRegistry.ts";
import {
  guardInput,
  validateStructuredOutput,
  logInference,
  logAudit,
  raiseValidationIncident,
  serviceClient as guardClient,
  FAIL_SAFE_MESSAGE,
} from "../_shared/aiGuard.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auditorDenial = await rejectAuditorOperation(req, corsHeaders);
  if (auditorDenial) return auditorDenial;

  try {
    const { screeningData, mseFindings, patientContext, mhgapModule, extractedEntities, crisisPathway } = await req.json();

    if (!mhgapModule?.moduleCode) {
      return new Response(
        JSON.stringify({
          error: 'A deterministic mhGAP module must be selected before a treatment plan can be generated.',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const clinicalContext = buildClinicalContext(screeningData, mseFindings, patientContext, mhgapModule, extractedEntities, crisisPathway);

    const systemPrompt = `You are a psychiatric clinical decision support system providing evidence-based treatment recommendations for Southern African mental health contexts. You support clinicians in Zimbabwe, South Africa, Botswana, and Zambia.

CRITICAL CONSTRAINTS:
- The mhGAP module and its in-scope interventions are PRE-SELECTED by a deterministic rules engine.
  You must stay within that module. Do NOT introduce interventions from another module and do NOT
  re-derive, re-band or dispute any supplied screening score.
- "AI suggests, clinician decides" — all recommendations require professional clinical review
- Never suggest specific medication dosages, frequencies or titration schedules under ANY
  circumstance — only medication classes and general principles
- Never make a definitive treatment decision — support clinical reasoning only
- Flag high-risk presentations for immediate escalation
- All outputs are prefixed: "AI-generated suggestion requiring clinical review"

BREVITY REQUIREMENT:
- Maximum 3 items per array field
- Each text field: 1–2 sentences only
- Omit fields that do not apply to this specific presentation

CLINICAL FRAMEWORK:
1. WHO mhGAP guidelines — primary reference for all recommendations
2. NICE guidelines — secondary reference
3. Stepped-care model — least intensive effective intervention first
4. Resource-aware — consider medication availability and specialist access in Southern African settings
5. Culturally sensitive — acknowledge traditional healing contexts and family/community systems

CULTURAL CONTEXT:
- Traditional healers (n'anga, sangoma) play important roles — acknowledge, do not dismiss
- Family and community involvement in care decisions is often appropriate and expected
- Stigma around mental health is significant — psychoeducation framing matters
- kufungisisa (Shona): "thinking too much" — depression/anxiety, commonly reported
- moyo unorwadza (Shona): "the heart is painful" — somatic expression of grief
- amafufunyana (Zulu/Xhosa): spirit possession — ICD-11 6B63, culturally appropriate explanation

STRUCTURE: Provide primary interventions, psychosocial interventions, pharmacological considerations (class only, no dosages), monitoring plan, and referral criteria.`;

    // Model, safety preamble and prompt all come from the governance registry.
    const aiConfig = await resolveAIConfig("generate-treatment-plan", systemPrompt);

    const toolSchema = {
      type: 'object',
      properties: {
        primary_interventions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              intervention: { type: 'string' },
              rationale: { type: 'string' },
              evidence_base: { type: 'string' },
              priority: { type: 'string', enum: ['urgent', 'high', 'moderate', 'low'] }
            },
            required: ['intervention', 'rationale', 'evidence_base', 'priority']
          }
        },
        psychosocial_interventions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              therapy_type: { type: 'string' },
              description: { type: 'string' },
              target_symptoms: { type: 'array', items: { type: 'string' } },
              session_frequency: { type: 'string' },
              evidence_level: { type: 'string' }
            },
            required: ['therapy_type', 'description', 'target_symptoms']
          }
        },
        pharmacological_considerations: {
          type: 'object',
          properties: {
            indicated: { type: 'boolean' },
            medication_classes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  class: { type: 'string' },
                  rationale: { type: 'string' },
                  monitoring_requirements: { type: 'string' },
                  cultural_considerations: { type: 'string' }
                }
              }
            },
            contraindications_to_assess: { type: 'array', items: { type: 'string' } }
          }
        },
        monitoring_plan: {
          type: 'object',
          properties: {
            follow_up_frequency: { type: 'string' },
            outcome_measures: { type: 'array', items: { type: 'string' } },
            red_flags: { type: 'array', items: { type: 'string' } },
            review_timeline: { type: 'string' }
          }
        },
        referral_criteria: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              trigger: { type: 'string' },
              specialist_type: { type: 'string' },
              urgency: { type: 'string', enum: ['immediate', 'urgent', 'routine'] }
            }
          }
        },
        cultural_adaptations: { type: 'array', items: { type: 'string' } },
        patient_education_points: { type: 'array', items: { type: 'string' } }
      },
      required: ['primary_interventions', 'psychosocial_interventions', 'monitoring_plan', 'referral_criteria']
    };

    const guard = guardInput(clinicalContext);
    const startedAt = Date.now();
    const db = guardClient();

    const callModel = (correction?: string) => fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: aiConfig.modelId,
        messages: [
          { role: 'system', content: aiConfig.systemPrompt },
          { role: 'user', content: asUserContent(guard.text) },
          ...(correction ? [{ role: 'user', content: correction }] : []),
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'generate_treatment_plan',
              description: 'Generate structured evidence-based treatment recommendations',
              parameters: toolSchema,
            },
          },
        ],
        tool_choice: { type: 'function', function: { name: 'generate_treatment_plan' } },
      }),
    });

    const response = await callModel();

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Lovable AI error:', response.status, errorText);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add credits to your Lovable workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const extractArgs = async (res: Response) => {
      const d = await res.json();
      const args = d?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
      if (!args) return '';
      return typeof args === 'string' ? args : JSON.stringify(args);
    };

    const REQUIRED = ['primary_interventions', 'psychosocial_interventions', 'monitoring_plan', 'referral_criteria'];
    let outcome = validateStructuredOutput<Record<string, unknown>>(await extractArgs(response), REQUIRED);
    let retried = false;

    if (!outcome.valid) {
      // One retry, then fail safe.
      retried = true;
      const retryRes = await callModel(
        `Your previous response was rejected: ${outcome.errors.join('; ')}. Return the complete structured plan with no medication names, doses, strengths or frequencies.`,
      );
      outcome = retryRes.ok
        ? validateStructuredOutput<Record<string, unknown>>(await extractArgs(retryRes), REQUIRED)
        : outcome;
    }

    const dosageBlocked = outcome.errors.some((e) => e.includes('dosage'));

    await logInference(db, {
      function_name: 'generate-treatment-plan',
      model_id: aiConfig.modelId,
      model_version: aiConfig.modelVersionLabel,
      prompt_template_id: aiConfig.promptTemplateId,
      input_chars: guard.originalChars,
      injection_detected: guard.detected,
      injection_patterns: guard.patterns,
      schema_valid: outcome.valid,
      validation_errors: outcome.valid ? null : outcome.errors,
      retried,
      dosage_blocked: dosageBlocked,
      latency_ms: Date.now() - startedAt,
    });

    if (guard.detected) {
      await logAudit(db, {
        action: 'injection_pattern_detected',
        resource_type: 'CarePlan',
        outcome: 'flagged',
        description: `generate-treatment-plan: ${guard.patterns.join(', ')}`,
      });
    }

    if (!outcome.valid) {
      await logAudit(db, {
        action: dosageBlocked ? 'dosage_pattern_blocked' : 'output_validation_failed',
        resource_type: 'CarePlan',
        outcome: 'failure',
        description: `generate-treatment-plan: ${outcome.errors.join('; ')}`,
      });
      await raiseValidationIncident(db, {
        function_name: 'generate-treatment-plan',
        errors: outcome.errors,
        dosage: dosageBlocked,
      });
      return new Response(
        JSON.stringify({ error: FAIL_SAFE_MESSAGE, validation_failed: true }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const treatmentPlan = scrubDosages(outcome.data as Record<string, unknown>);

    console.log('Treatment plan generated successfully');

    return new Response(
      JSON.stringify({
        treatmentPlan,
        mhgapModule,
        mhgapVersion: MHGAP_VERSION,
        rulesEngineVersion: RULES_ENGINE_VERSION,
        aiLayerLabel: AI_LAYER_LABEL,
        modelId: aiConfig.modelId,
        modelVersion: aiConfig.modelVersionLabel,
        promptTemplateId: aiConfig.promptTemplateId,
        promptTemplateVersion: aiConfig.promptTemplateVersion,
        provenance: provenanceOf(aiConfig).provenance,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    if (error instanceof NoActiveModelError) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    console.error('Error generating treatment plan:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to generate treatment plan' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function buildClinicalContext(
  screeningData: any[],
  mseFindings: any,
  patientContext: any,
  mhgapModule?: any,
  extractedEntities?: any,
  crisisPathway?: any,
): string {
  let context = 'CLINICAL ASSESSMENT SUMMARY — please generate evidence-based treatment recommendations.\n';
  context += 'All scores and the mhGAP module below were produced by a deterministic rules engine. Do not recalculate them.\n\n';

  if (mhgapModule) {
    context += `## Pre-selected mhGAP Module (${mhgapModule.mhgapVersion || MHGAP_VERSION})\n`;
    context += `- ${mhgapModule.moduleCode} — ${mhgapModule.moduleName}\n`;
    if (Array.isArray(mhgapModule.interventions)) {
      context += `- Interventions in scope: ${mhgapModule.interventions.join('; ')}\n`;
    }
    context += '\n';
  }

  if (crisisPathway && crisisPathway.pathwayType && crisisPathway.pathwayType !== 'none') {
    context += `## Crisis pathway (deterministic)\n- ${crisisPathway.pathwayType} — urgency: ${crisisPathway.urgency}\n\n`;
  }

  if (extractedEntities) {
    context += '## Extracted Clinical Entities (NLP layer output — not scored)\n';
    context += `${JSON.stringify(extractedEntities, null, 1)}\n\n`;
  }

  if (patientContext) {
    context += '## Patient Context\n';
    context += `- Age band: ${patientContext.age_band || patientContext.age || 'Not specified'}\n`;
    context += `- Gender: ${patientContext.gender || 'Not specified'}\n`;
    context += `- Cultural background: ${patientContext.cultural_background || 'Not specified'}\n`;
    context += `- Language preference: ${patientContext.language_preference || 'Not specified'}\n\n`;
  }

  if (screeningData && screeningData.length > 0) {
    context += '## Screening Assessment Results\n';
    screeningData.forEach(screening => {
      context += `- ${screening.tool_type}: Score ${screening.total_score} — ${screening.severity_level} (${screening.interpretation})\n`;
    });
    context += '\n';
  }

  if (mseFindings) {
    context += '## Mental State Examination Findings\n';
    if (mseFindings.appearance) context += `- Appearance/Behaviour: ${mseFindings.appearance}\n`;
    if (mseFindings.speech) context += `- Speech/Thought: ${mseFindings.speech}\n`;
    if (mseFindings.mood) context += `- Mood/Affect: ${mseFindings.mood}\n`;
    if (mseFindings.perception) context += `- Perception: ${mseFindings.perception}\n`;
    if (mseFindings.risk) context += `- Risk: ${mseFindings.risk}\n`;
    if (mseFindings.clinical_impressions) context += `- Clinical Impressions: ${mseFindings.clinical_impressions}\n`;
    context += '\n';
  }

  context += 'Generate WHO mhGAP-aligned treatment recommendations for this presentation.';
  return context;
}
