/** Auditor privileges never include clinical processing, even alongside other roles. */
export const isReadOnlyAuditor = (roles: string[]): boolean => roles.includes("ethics_auditor");