ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'ethics_auditor';
CREATE OR REPLACE FUNCTION public.is_ethics_auditor() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text = 'ethics_auditor') $$;
REVOKE ALL ON FUNCTION public.is_ethics_auditor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_ethics_auditor() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.can_read_ethics_evidence() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public.is_ethics_auditor() AND EXISTS (SELECT 1 FROM public.pilot_config WHERE pilot_mode AND NOT allow_real_data) AND NOT EXISTS (SELECT 1 FROM public.patients WHERE NOT synthetic) $$;
REVOKE ALL ON FUNCTION public.can_read_ethics_evidence() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_ethics_evidence() TO authenticated, service_role;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['audit_events','ai_incidents','ai_inference_events','model_versions','prompt_templates','ai_safety_preambles','eval_results','golden_cases','ai_model_cards','ai_confidence_log','ai_drift_metrics','rules_engine_versions','consents','patient_intake_consents','self_assessment_consents','fhir_resources'] LOOP
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
    EXECUTE format('CREATE POLICY ethics_auditor_evidence_read ON public.%I FOR SELECT TO authenticated USING (public.can_read_ethics_evidence())',t);
  END LOOP;
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('CREATE POLICY ethics_auditor_no_insert ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_ethics_auditor())',t);
    EXECUTE format('CREATE POLICY ethics_auditor_no_update ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.is_ethics_auditor()) WITH CHECK (NOT public.is_ethics_auditor())',t);
    EXECUTE format('CREATE POLICY ethics_auditor_no_delete ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT public.is_ethics_auditor())',t);
  END LOOP;
END $$;
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.handle_new_user()'::regprocedure) INTO definition;
 definition := replace(definition, 'IF requested_role = ''admin'' THEN', 'IF requested_role::text IN (''admin'', ''ethics_auditor'', ''principal_investigator'', ''safety_monitor'') THEN');
 EXECUTE definition;
END $$;