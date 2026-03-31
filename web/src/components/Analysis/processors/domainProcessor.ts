interface ManagedDomainResult {
    is_nxdomain: boolean;
    is_available: boolean;
    root_domain: string | null;
    root_is_nxdomain: boolean;
    root_is_available: boolean;
    error: string | null;
}

export interface ProcessedManagedDomainResult {
    Domain: string;
    Status: string;
    'Root Domain': string;
    'Root Status': string;
    NXDOMAIN: string;
    'Root NXDOMAIN': string;
    Error: string;
}

export function processManagedDomainResults(results: Record<string, ManagedDomainResult>): ProcessedManagedDomainResult[] {
    return Object.entries(results).map(([managedDomain, result]) => ({
        Domain: managedDomain,
        Status: result.error ? 'Error' :
            result.is_nxdomain ? 'NXDOMAIN' :
                result.is_available ? 'Available' : 'Taken',
        NXDOMAIN: result.is_nxdomain ? 'Yes' : 'No',
        'Root Domain': result.root_domain || 'N/A',
        'Root Status': result.root_domain ? (
            result.root_is_nxdomain ? 'NXDOMAIN' :
                result.root_is_available ? 'Available' : 'Taken'
        ) : 'N/A',
        'Root NXDOMAIN': result.root_domain ? (result.root_is_nxdomain ? 'Yes' : 'No') : 'N/A',
        Error: result.error || ''
    }));
}