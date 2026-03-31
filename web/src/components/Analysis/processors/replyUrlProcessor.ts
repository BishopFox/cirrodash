export interface replyUrlProcessorResult {
    app_id: string;
    display_name: string;
    app_tenant_id: string;
    is_nxdomain: boolean;
    is_available: boolean;
    root_domain: string | null;
    root_is_nxdomain: boolean;
    root_iana_available: boolean;
    reply_url: string;
    error: string | null;
}

export interface ProcessedReplyUrlDomainResult {
    'App ID': string;
    'App Tenant ID': string;
    'Display Name': string;
    'NXDOMAIN': string;
    'Root Domain': string;
    'Root NXDOMAIN': string;
    'Root IANA Available': string;
    'Reply URL': string;
    'Error': string;
}

export function processReplyUrlDomainResults(results: replyUrlProcessorResult[]): ProcessedReplyUrlDomainResult[] {
    return results.map((result) => ({
        'App ID': result.app_id,
        'Display Name': result.display_name,
        'App Tenant ID': result.app_tenant_id,
        'NXDOMAIN': result.is_nxdomain ? 'Yes' : 'No',
        'Root Domain': result.root_domain || 'N/A',
        'Root NXDOMAIN': result.root_domain ? (result.root_is_nxdomain ? 'Yes' : 'No') : 'N/A',
        'Root IANA Available': result.root_iana_available ? 'Yes' : 'No',
        'Reply URL': result.reply_url,
        'Error': result.error || ''
    }));
}