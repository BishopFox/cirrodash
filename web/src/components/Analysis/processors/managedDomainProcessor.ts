export interface ManagedDomainResult {
    is_nxdomain: boolean;
    is_available: boolean;
    root_domain: string | null;
    root_is_nxdomain: boolean;
    root_iana_available: boolean;
    error: string | null;
}

export interface ProcessedManagedDomainResult {
    Domain: string;
    NXDOMAIN: string;
    'Root Domain': string;
    'Root NXDOMAIN': string;
    'Root IANA Available': string;
    Error: string;
}

export function processManagedDomainResults(results: Record<string, ManagedDomainResult>): ProcessedManagedDomainResult[] {
    return Object.entries(results).map(([managedDomain, result]) => ({
        Domain: managedDomain,
        NXDOMAIN: result.is_nxdomain ? 'Yes' : 'No',
        'Root Domain': result.root_domain || 'N/A',
        'Root NXDOMAIN': result.root_is_nxdomain ? 'Yes' : 'No',
        'Root IANA Available': result.root_iana_available ? 'Yes' : 'No',
        Error: result.error || ''
    }));
}