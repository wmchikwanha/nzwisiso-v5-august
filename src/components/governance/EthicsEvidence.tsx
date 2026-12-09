import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, RefreshCw, Eye } from "lucide-react";

export const EVIDENCE_SOURCES = [
  { table: "audit_events", label: "Audit log", order: "recorded_at" },
  { table: "ai_incidents", label: "Safety reports & corrective actions", order: "created_at" },
  { table: "ai_inference_events", label: "AI safety checks", order: "created_at" },
  { table: "ai_confidence_log", label: "Model-reported confidence & overrides", order: "created_at" },
  { table: "ai_drift_metrics", label: "Drift monitoring", order: "created_at" },
  { table: "model_versions", label: "Model versions", order: "created_at" },
  { table: "prompt_templates", label: "Prompt history", order: "created_at" },
  { table: "ai_safety_preambles", label: "Safety preambles", order: "created_at" },
  { table: "eval_results", label: "Evaluation results", order: "created_at" },
  { table: "golden_cases", label: "Safety test cases", order: "created_at" },
  { table: "ai_model_cards", label: "Model cards", order: "created_at" },
  { table: "rules_engine_versions", label: "Screening rule versions", order: "created_at" },
  { table: "consents", label: "Recorded consent", order: "created_at" },
  { table: "patient_intake_consents", label: "Intake consent", order: "granted_at" },
  { table: "self_assessment_consents", label: "Self-assessment consent", order: "granted_at" },
  { table: "fhir_resources", label: "Versioned FHIR records", order: "created_at" },
] as const;

type EvidenceRow = Record<string, unknown>;
const PAGE_SIZE = 25;
const display = (value: unknown): string => value == null ? "—" : typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
const timestamp = (value: unknown) => {
  if (typeof value !== "string") return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().replace("T", " ").replace("Z", " UTC");
};

export function EthicsEvidence() {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<EvidenceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<EvidenceRow | null>(null);
  const [filters, setFilters] = useState({ action: "", actor: "", patient: "", outcome: "", from: "", to: "" });
  const source = EVIDENCE_SOURCES[sourceIndex];
  const isAudit = source.table === "audit_events";

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      let result;
      if (source.table === "audit_events") {
        let query = supabase.from("audit_events").select("*", { count: "exact" });
        if (filters.action.trim()) query = query.eq("action", filters.action.trim());
        if (filters.actor.trim()) query = query.eq("actor_id", filters.actor.trim());
        if (filters.patient.trim()) query = query.eq("patient_id", filters.patient.trim());
        if (filters.outcome) query = query.eq("outcome", filters.outcome);
        if (filters.from) query = query.gte("recorded_at", `${filters.from}T00:00:00Z`);
        if (filters.to) query = query.lte("recorded_at", `${filters.to}T23:59:59.999999Z`);
        result = await query.order("recorded_at", { ascending: false }).order("id").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      } else {
        result = await supabase.from(source.table).select("*", { count: "exact" }).order(source.order, { ascending: false }).order("id").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      }
      if (!active) return;
      if (result.error) { setError(result.error.message); setRows([]); setTotal(0); }
      else { setRows((result.data ?? []) as unknown as EvidenceRow[]); setTotal(result.count ?? 0); }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [source, page, filters, refresh]);

  const setFilter = (field: keyof typeof filters, value: string) => { setPage(0); setFilters((old) => ({ ...old, [field]: value })); };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 w-full sm:w-96 space-y-2">
        <Label htmlFor="evidence-source">Evidence collection</Label>
        <Select value={String(sourceIndex)} onValueChange={(value) => { setSourceIndex(Number(value)); setPage(0); setRows([]); }}>
          <SelectTrigger id="evidence-source"><SelectValue /></SelectTrigger>
          <SelectContent>{EVIDENCE_SOURCES.map((item, index) => <SelectItem key={item.table} value={String(index)}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Button variant="outline" onClick={() => setRefresh((value) => value + 1)} disabled={loading}><RefreshCw className="h-4 w-4" /> Refresh evidence</Button>
    </div>
    {isAudit && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="audit-action">Action (exact)</Label><Input id="audit-action" value={filters.action} onChange={(e) => setFilter("action", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="audit-actor">Actor ID</Label><Input id="audit-actor" value={filters.actor} onChange={(e) => setFilter("actor", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="audit-patient">Patient ID</Label><Input id="audit-patient" value={filters.patient} onChange={(e) => setFilter("patient", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="audit-outcome">Outcome</Label><Input id="audit-outcome" value={filters.outcome} onChange={(e) => setFilter("outcome", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="audit-from">From (UTC)</Label><Input id="audit-from" type="date" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="audit-to">To (UTC)</Label><Input id="audit-to" type="date" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} /></div>
      <Button variant="ghost" className="justify-self-start" onClick={() => { setPage(0); setFilters({ action: "", actor: "", patient: "", outcome: "", from: "", to: "" }); }}>Clear filters</Button>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">{source.label}</h2>
      <p className="text-sm text-muted-foreground" aria-live="polite">{loading ? "Loading evidence…" : `${total} records · Page ${page + 1} of ${Math.max(1, Math.ceil(total / PAGE_SIZE))}`}</p>
    </div>
    {error ? <div role="alert" className="border border-destructive p-4 text-sm text-destructive">Evidence could not be loaded: {error}</div> :
      <Table><TableHeader><TableRow>
        <TableHead>Timestamp (UTC)</TableHead><TableHead>{isAudit ? "Actor / role" : "Record"}</TableHead><TableHead>{isAudit ? "Action / resource" : "Context"}</TableHead><TableHead>{isAudit ? "Outcome" : "Status / version"}</TableHead><TableHead>Details</TableHead>
      </TableRow></TableHeader><TableBody>
        {!loading && rows.map((row) => <TableRow key={display(row.id)}>
          <TableCell className="whitespace-nowrap text-xs">{timestamp(row[source.order])}</TableCell>
          <TableCell className="max-w-64 break-words text-xs">{isAudit ? <><p>{display(row.actor_role)}</p><p className="text-muted-foreground">{display(row.actor_id)}</p></> : display(row.function_name ?? row.model_name ?? row.consent_type ?? row.resource_type ?? row.case_name ?? row.id)}</TableCell>
          <TableCell className="max-w-80 break-words text-xs">{isAudit ? <><p>{display(row.action)} · {display(row.resource_type)}</p><p className="text-muted-foreground">{display(row.description)}</p></> : display(row.description ?? row.source_function ?? row.patient_id ?? row.model_id ?? row.intended_use ?? row.session_id ?? row.version)}</TableCell>
          <TableCell className="text-xs">{display(row.outcome ?? row.status ?? row.severity ?? row.version ?? row.passed ?? row.schema_valid ?? row.granted ?? row.flagged)}</TableCell>
          <TableCell><Button size="sm" variant="outline" onClick={() => setSelected(row)} aria-label={`View full record ${display(row.id)}`}><Eye className="h-4 w-4" /> View</Button></TableCell>
        </TableRow>)}
        {(loading || !rows.length) && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">{loading ? "Loading…" : "No evidence records match this view. No evaluation or approval is implied."}</TableCell></TableRow>}
      </TableBody></Table>}
    <div className="flex justify-end gap-2">
      <Button variant="outline" disabled={loading || page === 0} onClick={() => setPage((value) => value - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
      <Button variant="outline" disabled={loading || (page + 1) * PAGE_SIZE >= total} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
    </div>
    <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Full evidence record</DialogTitle><DialogDescription>{source.label} · Read-only · All stored fields</DialogDescription></DialogHeader>
        <dl className="space-y-4 min-w-0">{selected && Object.entries(selected).map(([key, value]) => <div key={key} className="border-b pb-3 min-w-0"><dt className="font-semibold text-sm">{key.replace(/_/g, " ")}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">{display(value)}</dd></div>)}</dl>
      </DialogContent>
    </Dialog>
  </section>;
}