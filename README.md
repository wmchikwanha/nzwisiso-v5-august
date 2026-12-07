# Nzwisiso

## A culturally aligned mental-health decision-support prototype for Zimbabwean primary care

Nzwisiso is a research and design prototype exploring how digital tools can support more culturally responsive mental-health assessment, documentation and referral in Zimbabwean primary care.

It is designed around a simple principle: a person’s words, language and cultural context should not be flattened into a generic clinical category before a qualified health professional has had the opportunity to understand them.

> **Status:** research prototype for controlled demonstration and validation planning. Nzwisiso is not a diagnostic device, clinical service or substitute for a qualified mental-health professional. Do not use it with real patient data or for unsupervised clinical decision-making.

## Related publication

**[Nzwisiso: a design posture for community mental health decision support in Zimbabwean primary care](https://doi.org/10.5281/zenodo.24794757)**

The paper sets out the design posture, intended context and boundaries of the prototype. The repository should be read alongside the paper rather than treated as evidence of clinical effectiveness or regulatory approval.

## What the prototype explores

The repository brings together a set of components for a community- and primary-care-oriented workflow, including:

- culturally aware narrative intake and idiom-sensitive interpretation support;
- multilingual interface foundations, including English, Shona, Ndebele and other supported language pathways;
- structured screening workflows, including PHQ-9, GAD-7, PCL-5, MMSE, PRIMER-5, PSQ and SSQ-14 components;
- separate workflows for patients, community health workers, facilities and administrators;
- client history, referral and follow-up support for community health workers;
- crisis-protocol and first-aid pathways with explicit escalation boundaries;
- treatment-plan suggestions and diagnostic-formulation support presented for professional review;
- governance, audit-trail and incident-reporting components;
- offline-first data and audio-handling foundations for constrained-connectivity settings;
- export and interoperability foundations, including PDF and sandboxed FHIR resources; and
- a provisional idiom library with cultural-safety flags such as “do not pathologise”.

These are prototype capabilities and architectural explorations. Their presence in the repository does not establish that any component has been clinically validated, culturally validated by an expert panel, or approved for operational use.

## Safety and clinical boundaries

Nzwisiso is deliberately positioned as decision support rather than autonomous diagnosis. Any future real-person use would require, at minimum:

- clinical safety-case development and independent professional review;
- validation with affected communities and relevant Zimbabwean health practitioners;
- privacy, consent, retention, access-control and data-residency decisions;
- cybersecurity and infrastructure assessment;
- formal review of screening instruments, translations and cultural interpretations;
- defined crisis escalation and referral arrangements; and
- appropriate regulatory, institutional and ethics approvals.

The current cultural idiom and clinical interpretation content is provisional. An AI-generated suggestion can be incorrect, incomplete, culturally unsafe or clinically misleading. Human judgement remains essential at every stage.

## Technical direction

The application is a Vite/React/TypeScript prototype with Supabase integration. The repository includes foundations for:

- role-based access and facility administration;
- rules-based screening and triage support;
- multilingual content and language selection;
- local/offline storage with later synchronisation;
- audio capture and retention controls;
- structured governance and incident workflows; and
- controlled export and interoperability experiments.

The codebase is intentionally a working research artefact. It contains implemented features, pilot-build experiments and open architectural work; it should not be mistaken for a production deployment specification.

## Development

Requirements: Node.js and npm.

```sh
git clone https://github.com/wmchikwanha/nzwisiso-v5-august.git
cd nzwisiso-v5-august
npm install
npm run dev
```

Before any controlled demonstration, review the prototype-limit notices, pilot-build notes and relevant safety documentation in `docs/`. Never place identifiable patient information, credentials or production secrets in the repository or a development environment.

## Author

Walter M. Chikwanha · [ORCID 0000-0002-1822-2168](https://orcid.org/0000-0002-1822-2168)
