DO $$ DECLARE t text; p text; predicate text; BEGIN
 FOR t,p IN SELECT * FROM (VALUES ('golden_cases','golden_cases_read'), ('eval_results','eval_results_read'), ('ai_safety_preambles','preambles_read'), ('prompt_templates','prompt_templates_read'), ('model_versions','model_versions_read'), ('rules_engine_versions','Signed-in users can read rules engine versions')) AS policies(t,p) LOOP
 predicate := 'public.has_role(auth.uid(), ''admin'') OR public.has_role(auth.uid(), ''principal_investigator'') OR public.has_role(auth.uid(), ''safety_monitor'')';
 IF t IN ('model_versions','rules_engine_versions') THEN predicate := predicate || ' OR public.has_role(auth.uid(), ''psychiatrist'') OR public.has_role(auth.uid(), ''mh_nurse'') OR public.has_role(auth.uid(), ''chw'')'; END IF;
 EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated USING (%s)',p,t,predicate);
 END LOOP;
END $$;