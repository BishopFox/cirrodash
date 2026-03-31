export interface appRedirectUriProcessorResult {
    app_id: string;
    display_name: string;
    publisher_domain: string;
    sign_in_audience: string;
    redirect_uri: string;
    is_nxdomain: boolean;
    root_domain: string | null;
    root_is_nxdomain: boolean;
    root_iana_available: boolean;
    error: string | null;
}

export interface ProcessedAppRedirectUriResult {
    'App ID': string;
    'Display Name': string;
    'Publisher Domain': string;
    'Sign In Audience': string;
    'Redirect URI': string;
    'NXDOMAIN': string;
    'Root Domain': string;
    'Root NXDOMAIN': string;
    'Root IANA Available': string;
    'Error': string;
}

export function processAppRedirectUriDomainResults(results: appRedirectUriProcessorResult[]): ProcessedAppRedirectUriResult[] {
    return results.map((result) => ({
        'App ID': result.app_id,
        'Display Name': result.display_name,
        'Publisher Domain': result.publisher_domain,
        'Sign In Audience': result.sign_in_audience,
        'Redirect URI': result.redirect_uri,
        'NXDOMAIN': result.is_nxdomain ? 'Yes' : 'No',
        'Root Domain': result.root_domain || 'N/A',
        'Root NXDOMAIN': result.root_is_nxdomain ? 'Yes' : 'No',
        'Root IANA Available': result.root_iana_available ? 'Yes' : 'No',
        'Error': result.error || ''
    }));
}