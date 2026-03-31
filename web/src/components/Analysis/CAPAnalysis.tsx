import React, { useEffect, useMemo, useState } from 'react';
import { Banner, LoadingSpinner, TextInput, Select, FilledButton, Radio, Typography } from '@neo4j-ndl/react';
import { neo4jService } from '../../services/neo4jService';
import { UserIconOutline } from '@neo4j-ndl/react/icons';


// Shape of a conditional access policy. Extend as backend fields evolve.
interface ConditionalAccessPolicy {
  id: string;
  displayName: string;
  state?: string;
  description?: string;
  createdDateTime?: string;
  modifiedDateTime?: string;
  conditions?: {
    usersInclude?: string[];
    usersExclude?: string[];
    groupsInclude?: string[];
    groupsExclude?: string[];
    rolesInclude?: string[];
    rolesExclude?: string[];
    applicationsInclude?: string[];
    applicationsExclude?: string[];
    platformsInclude?: string[];
    platformsExclude?: string[];
    locationsInclude?: string[];
    locationsExclude?: string[];
    deviceStates?: string[];
    clientAppTypes?: string[];
    signInRiskLevels?: string[];
    userRiskLevels?: string[];
    authenticationFlows?: string[];
  };
  grantControls?: string[];
  grantControlsOperator?: string;
  sessionControls?: string[];
  authenticationStrength?: string;
}

interface GraphObject {
  id?: string;
  displayName?: string;
  userPrincipalName?: string;
}

const stateStyles: Record<string, string> = {
  enabled: 'bg-green-100 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-100 dark:border-green-800',
  reportonly: 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-100 dark:border-amber-800',
  disabled: 'bg-slate-100 text-slate-800 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-100 dark:border-slate-700',
  unknown: 'bg-slate-100 text-slate-800 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-100 dark:border-slate-700'
};

type StateOption = { value: string; label: string };

const stateOptions: StateOption[] = [
  { value: 'all', label: 'All states' },
  { value: 'enabled', label: 'Enabled' },
  { value: 'reportonly', label: 'Report-only' },
  { value: 'disabled', label: 'Disabled' }
];

const identityTypeOptions: StateOption[] = [
  { value: 'objectId', label: 'Object ID' },
  { value: 'upn', label: 'UPN' }
];

const platformOptions = [
  { value: 'android', label: 'Android' },
  { value: 'ios', label: 'iOS' },
  { value: 'macos', label: 'macOS' },
  { value: 'windows', label: 'Windows' },
  { value: 'linux', label: 'Linux' }
];

const clientAppOptions = [
  { value: 'Browser', label: 'Browser' },
  { value: 'mobileAppsAndDesktopClients', label: 'Mobile apps & desktop' },
  { value: 'exchangeActiveSync', label: 'Exchange ActiveSync' },
  { value: 'other', label: 'Other' }
];

const formatCountList = (items?: string[], emptyLabel = 'None') => {
  if (!items || items.length === 0) return emptyLabel;
  const normalized = items.map(item => (item ?? '').toString());
  if (normalized.some(v => v.toLowerCase() === 'all')) return 'All';
  if (normalized.some(v => v.toLowerCase() === 'none')) return 'None';
  const count = normalized.length;
  return `${count} item${count === 1 ? '' : 's'}`;
};

const formatList = (items?: string[], emptyLabel = 'None') => {
  if (!items || items.length === 0) return emptyLabel;
  return items.map(item => (item ?? '').toString()).join(', ');
};

const formatRiskList = (items?: string[], emptyLabel = 'None') => {
  if (!items || items.length === 0) return emptyLabel;
  return items.map(item => (item ?? '').toString()).join(', ');
};

const SectionLabel: React.FC<{ label: string }> = ({ label }) => (
  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--theme-text-secondary)]">{label}</span>
);

const Chip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="px-2 py-1 rounded-md text-xs bg-[var(--theme-background-light)] border border-[var(--theme-border)] text-[var(--theme-text)]">
    {children}
  </span>
);

const parseJson = (value: any) => {
  if (typeof value !== 'string') return value || null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const safeArray = (value: any): string[] => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  return [String(value)];
};

const resolveAuthStrength = (value: any): string | undefined => {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (typeof value === 'object') return value.displayName || value.id || 'custom';
  return String(value);
};

const isGuid = (value: string) => /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(value.trim());

type EvaluationVerdict = 'not-evaluated' | 'not-applicable' | 'blocked' | 'would-block' | 'allowed';

interface EvaluationResult {
  verdict: EvaluationVerdict;
  reasons: string[];
}

const verdictStyles: Record<EvaluationVerdict, string> = {
  'not-evaluated': '',
  'not-applicable': 'border-l-4 border-l-slate-300 dark:border-l-slate-600 opacity-60',
  'blocked': 'border-l-4 border-l-red-500 dark:border-l-red-400 bg-red-50/50 dark:bg-red-950/20',
  'would-block': 'border-l-4 border-l-amber-500 dark:border-l-amber-400 bg-amber-50/50 dark:bg-amber-950/20',
  'allowed': 'border-l-4 border-l-green-500 dark:border-l-green-400 bg-green-50/50 dark:bg-green-950/20',
};

const verdictLabels: Record<EvaluationVerdict, string> = {
  'not-evaluated': '',
  'not-applicable': 'Not Applicable',
  'blocked': 'Blocked',
  'would-block': 'Would Block',
  'allowed': 'Allowed',
};

const verdictBadgeStyles: Record<EvaluationVerdict, string> = {
  'not-evaluated': '',
  'not-applicable': 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  'blocked': 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
  'would-block': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  'allowed': 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
};

function evaluatePolicy(
  policy: ConditionalAccessPolicy,
  identityId: string,
  groupIds: string[],
  roleIds: string[],
  platform: string,
  clientApp: string,
  trusted: boolean | null,
  joined: boolean | null,
  compliant: boolean | null,
  mfaSatisfied: boolean,
  flow: 'authTransfer' | 'deviceCode' | null,
  uRisk: string | null,
  siRisk: string | null,
  appId: string,
): EvaluationResult {
  if (policy.state === 'disabled') {
    return { verdict: 'not-applicable', reasons: ['Policy is disabled'] };
  }

  const cond = policy.conditions || {};
  const lc = (arr?: string[]) => (arr || []).map(s => s.toLowerCase());

  const usersInc = lc(cond.usersInclude);
  const usersExc = lc(cond.usersExclude);
  const groupsInc = lc(cond.groupsInclude);
  const groupsExc = lc(cond.groupsExclude);
  const rolesInc = lc(cond.rolesInclude);
  const rolesExc = lc(cond.rolesExclude);
  const nid = identityId.toLowerCase();
  const memberGroupIds = groupIds.map(g => g.toLowerCase());
  const memberRoleIds = roleIds.map(r => r.toLowerCase());

  // User scope — check exclusions first (user directly or via group/role membership)
  if (usersExc.includes(nid)) {
    return { verdict: 'not-applicable', reasons: ['Identity is explicitly excluded'] };
  }
  const excludedViaGroup = groupsExc.find(g => memberGroupIds.includes(g));
  if (excludedViaGroup) {
    return { verdict: 'not-applicable', reasons: [`Excluded via group membership (${excludedViaGroup})`] };
  }
  const excludedViaRole = rolesExc.find(r => memberRoleIds.includes(r));
  if (excludedViaRole) {
    return { verdict: 'not-applicable', reasons: [`Excluded via role assignment (${excludedViaRole})`] };
  }

  // Check inclusions
  const includesAll = usersInc.includes('all');
  const directlyIncluded = usersInc.includes(nid);
  const includedViaGroup = groupsInc.find(g => memberGroupIds.includes(g));
  const includedViaRole = rolesInc.find(r => memberRoleIds.includes(r));
  const hasScope = usersInc.length > 0 || groupsInc.length > 0 || rolesInc.length > 0;
  if (!hasScope) {
    return { verdict: 'not-applicable', reasons: ['No user scope defined'] };
  }
  if (!includesAll && !directlyIncluded && !includedViaGroup && !includedViaRole) {
    return { verdict: 'not-applicable', reasons: ['Identity not in scope'] };
  }

  // Applications
  const appsInc = lc(cond.applicationsInclude);
  const appsExc = lc(cond.applicationsExclude);
  if (appId) {
    const aid = appId.toLowerCase();
    if (appsExc.includes(aid)) {
      return { verdict: 'not-applicable', reasons: [`App '${appId}' is explicitly excluded`] };
    }
    if (appsInc.length > 0 && !appsInc.includes('all') && !appsInc.includes('none') && !appsInc.includes(aid)) {
      return { verdict: 'not-applicable', reasons: [`App '${appId}' not in scope`] };
    }
  }

  // Platforms
  const platInc = lc(cond.platformsInclude);
  const platExc = lc(cond.platformsExclude);
  if (platInc.length > 0) {
    const p = platform.toLowerCase();
    if (!(platInc.includes('all') || platInc.includes(p)) || platExc.includes(p)) {
      return { verdict: 'not-applicable', reasons: [`Platform '${platform}' not in scope`] };
    }
  }

  // Client app types
  const caTypes = lc(cond.clientAppTypes);
  if (caTypes.length > 0 && !caTypes.includes(clientApp.toLowerCase()) && !caTypes.includes('all')) {
    return { verdict: 'not-applicable', reasons: [`Client app '${clientApp}' not in scope`] };
  }

  // Sign-in risk
  const siLevels = lc(cond.signInRiskLevels);
  if (siLevels.length > 0) {
    if (siRisk === null || !siLevels.includes(siRisk.toLowerCase())) {
      return { verdict: 'not-applicable', reasons: [`Sign-in risk '${siRisk ?? 'N/A'}' not in scope`] };
    }
  }

  // User risk
  const uLevels = lc(cond.userRiskLevels);
  if (uLevels.length > 0) {
    if (uRisk === null || !uLevels.includes(uRisk.toLowerCase())) {
      return { verdict: 'not-applicable', reasons: [`User risk '${uRisk ?? 'N/A'}' not in scope`] };
    }
  }

  // Locations
  const locInc = lc(cond.locationsInclude);
  const locExc = lc(cond.locationsExclude);
  if (locInc.length > 0 && trusted !== null) {
    const incAll = locInc.includes('all');
    const excTrusted = locExc.includes('alltrusted');
    if (incAll && excTrusted && trusted) {
      return { verdict: 'not-applicable', reasons: ['Trusted location is excluded'] };
    }
    const incTrusted = locInc.includes('alltrusted');
    if (incTrusted && !trusted) {
      return { verdict: 'not-applicable', reasons: ['Not at a trusted location'] };
    }
  }

  // Authentication flows
  const authFlows = lc(cond.authenticationFlows);
  if (authFlows.length > 0) {
    const flowMap: Record<string, string> = { authTransfer: 'authenticationtransfer', deviceCode: 'devicecodeflow' };
    const normFlow = flow ? (flowMap[flow] || flow.toLowerCase()) : null;
    if (!normFlow || !authFlows.includes(normFlow)) {
      return { verdict: 'not-applicable', reasons: [`Auth flow '${flow ?? 'N/A'}' not in scope`] };
    }
  }

  // --- Conditions match: evaluate grant controls ---
  const grants = (policy.grantControls || []).map(s => s.toLowerCase());
  const operator = (policy.grantControlsOperator || 'OR').toUpperCase();

  if (grants.length === 0) {
    return { verdict: 'allowed', reasons: ['Policy applies \u2013 no grant controls (session controls only)'] };
  }

  if (grants.includes('block')) {
    return { verdict: 'blocked', reasons: ['Grant control: block'] };
  }

  const checks: Record<string, boolean> = {};
  for (const g of grants) {
    if (g === 'mfa') checks['mfa'] = mfaSatisfied;
    else if (g === 'compliantdevice') checks['compliantDevice'] = compliant === true;
    else if (g === 'domainjoineddevice') checks['domainJoinedDevice'] = joined === true;
    else if (g.startsWith('auth-strength:')) checks[g] = false;
    else checks[g] = false;
  }

  const satisfied = Object.entries(checks).filter(([, v]) => v).map(([k]) => k);
  const unsatisfied = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  const allMet = operator === 'AND' ? unsatisfied.length === 0 : satisfied.length > 0;

  if (allMet) {
    return { verdict: 'allowed', reasons: [`Controls satisfied (${operator}): ${satisfied.join(', ')}`] };
  }
  return { verdict: 'would-block', reasons: [`Unsatisfied controls (${operator}): ${unsatisfied.join(', ')}`] };
}

export const CAPAnalysis: React.FC = () => {
  const [policies, setPolicies] = useState<ConditionalAccessPolicy[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState<StateOption>(stateOptions[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [identityType, setIdentityType] = useState<StateOption>(identityTypeOptions[0]);
  const [identityValue, setIdentityValue] = useState('');
  const [appId, setAppId] = useState('');
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [platformSelection, setPlatformSelection] = useState<string>('windows');
  const [clientAppSelection, setClientAppSelection] = useState<string>('Browser');
  const [trustedLocation, setTrustedLocation] = useState<boolean | null>(true);
  const [deviceJoined, setDeviceJoined] = useState<boolean | null>(null);
  const [deviceCompliant, setDeviceCompliant] = useState<boolean | null>(null);
  const [mfaSatisfied, setMfaSatisfied] = useState<boolean>(false);
  const [authFlow, setAuthFlow] = useState<'authTransfer' | 'deviceCode' | null>(null);
  const [userRisk, setUserRisk] = useState<'high' | 'medium' | 'low' | null>(null);
  const [signInRisk, setSignInRisk] = useState<'high' | 'medium' | 'low' | 'none' | null>(null);
  const [evaluationResults, setEvaluationResults] = useState<Record<string, EvaluationResult>>({});
  const [evaluated, setEvaluated] = useState(false);
  const [hideNotApplicable, setHideNotApplicable] = useState(false);

  const handlePlatformChange = (value: string) => {
    setPlatformSelection(value);
  };

  const handleClientAppChange = (value: string) => {
    setClientAppSelection(value);
  };

  useEffect(() => {
    const fetchPolicies = async () => {
      setLoading(true);
      setError(null);

      try {
        const result = await neo4jService.executeQuery('MATCH (n:ConditionalAccessPolicy) RETURN n');
        const mapped = (result.records || [])
          .map(record => {
            const node = record.n ?? record['n'];
            if (!node) return null;

            const props = (node as any).properties ?? node;

            const conditionsRaw = parseJson(props.conditions) ?? props.conditions ?? {};
            const grantControlsRaw = parseJson(props.grantControls) ?? props.grantControls ?? {};
            const sessionControlsRaw = parseJson(props.sessionControls) ?? props.sessionControls ?? {};

            const conditions = conditionsRaw || {};
            const usersObj = conditions.users || {};
            const platformsObj = conditions.platforms || {};
            const applicationsObj = conditions.applications || {};
            const locationsObj = conditions.locations || {};
            const devicesObj = conditions.devices || conditions.deviceStates || {};
            const authFlowsObj = conditions.authenticationFlows || {};

            const grantAuthStrength = grantControlsRaw?.authenticationStrength;
            const authStrengthLabel = resolveAuthStrength(grantAuthStrength);
            const grantList = [
              ...(grantControlsRaw?.builtInControls ?? []),
              ...(grantControlsRaw?.customAuthenticationFactors ?? []),
              ...(grantControlsRaw?.termsOfUse ?? []),
              authStrengthLabel ? `auth-strength:${authStrengthLabel}` : null
            ].filter(Boolean) as string[];

            const sessionList = (() => {
              if (Array.isArray(sessionControlsRaw)) return sessionControlsRaw.map(String);
              if (sessionControlsRaw && typeof sessionControlsRaw === 'object') {
                return Object.entries(sessionControlsRaw)
                  .filter(([, v]) => v)
                  .map(([k, v]) => `${k}:${typeof v === 'string' ? v : JSON.stringify(v)}`);
              }
              return [];
            })();

            const id = props.id || props.objectId || props.policyId || (node as any).identity?.toString();

            return {
              id: id || `${Math.random()}`,
              displayName: props.displayName || props.name || 'Unnamed Policy',
              description: props.description,
              state: props.state || props.status,
              createdDateTime: props.createdDateTime,
              modifiedDateTime: props.modifiedDateTime,
              conditions: {
                usersInclude: safeArray(usersObj.includeUsers || usersObj.include || props.users || props.usersIncluded),
                usersExclude: safeArray(usersObj.excludeUsers || usersObj.exclude || props.usersExcluded),
                groupsInclude: safeArray(usersObj.includeGroups || props.groups || props.groupsIncluded),
                groupsExclude: safeArray(usersObj.excludeGroups || props.groupsExcluded),
                rolesInclude: safeArray(usersObj.includeRoles || props.roles || props.rolesIncluded),
                rolesExclude: safeArray(usersObj.excludeRoles || props.rolesExcluded),
                applicationsInclude: safeArray(applicationsObj.includeApplications || applicationsObj.includeUserActions || props.applications || props.apps || props.appIds),
                applicationsExclude: safeArray(applicationsObj.excludeApplications || props.appsExcluded || props.applicationsExcluded),
                platformsInclude: safeArray(platformsObj.includePlatforms || props.platforms || props.devicePlatforms),
                platformsExclude: safeArray(platformsObj.excludePlatforms || props.platformsExcluded),
                locationsInclude: safeArray(locationsObj.includeLocations || props.locations || props.locationIds),
                locationsExclude: safeArray(locationsObj.excludeLocations || props.locationsExcluded || props.excludedLocations),
                deviceStates: safeArray(devicesObj.includeDeviceStates || props.deviceStates),
                clientAppTypes: safeArray(conditions.clientAppTypes || props.clientAppTypes),
                signInRiskLevels: safeArray(conditions.signInRiskLevels || props.signInRiskLevels),
                userRiskLevels: safeArray(conditions.userRiskLevels || props.userRiskLevels),
                authenticationFlows: safeArray(authFlowsObj.transferMethods)
              },
              grantControls: grantList,
              grantControlsOperator: grantControlsRaw?.operator || 'OR',
              sessionControls: sessionList,
              authenticationStrength: authStrengthLabel
            } as ConditionalAccessPolicy;
          })
          .filter(Boolean) as ConditionalAccessPolicy[];

        setPolicies(mapped);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to load conditional access policies';
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchPolicies();
  }, []);

  const normalizedPolicies = useMemo(() =>
    policies.map(policy => {
      const rawState = (policy.state || 'unknown').toLowerCase();
      const normalizedState = rawState === 'enabledforreportingbutnotenforced' ? 'reportonly' : rawState;
      return { ...policy, state: normalizedState };
    }),
    [policies]);

  const filteredPolicies = useMemo(() => {
    const byState = stateFilter.value === 'all'
      ? normalizedPolicies
      : normalizedPolicies.filter(policy => (policy.state || 'unknown') === stateFilter.value);

    const afterNA = (hideNotApplicable && evaluated)
      ? byState.filter(policy => (evaluationResults[policy.id]?.verdict || 'not-evaluated') !== 'not-applicable')
      : byState;

    const term = searchTerm.trim().toLowerCase();
    if (!term) return afterNA;

    return afterNA.filter(policy => (policy.displayName || '').toLowerCase().includes(term));
  }, [normalizedPolicies, stateFilter, searchTerm, hideNotApplicable, evaluated, evaluationResults]);

  const summary = useMemo(() => {
    const totals = { total: normalizedPolicies.length, enabled: 0, reportOnly: 0, disabled: 0 };
    normalizedPolicies.forEach(p => {
      if (p.state === 'enabled') totals.enabled += 1;
      if (p.state === 'reportonly') totals.reportOnly += 1;
      if (p.state === 'disabled') totals.disabled += 1;
    });
    return totals;
  }, [normalizedPolicies]);

  // Memoize policy card rendering to avoid re-running the heavy map when unrelated state (e.g., identity input) changes
  const policyCards = useMemo(() => (
    filteredPolicies.map(policy => {
      const stateKey = (policy.state || 'unknown') as keyof typeof stateStyles;
      const stateClass = stateStyles[stateKey] || stateStyles.unknown;
      const verdict = evaluated ? (evaluationResults[policy.id]?.verdict || 'not-evaluated') : 'not-evaluated';
      const vClass = verdictStyles[verdict];
      const vLabel = verdictLabels[verdict];
      const vBadge = verdictBadgeStyles[verdict];
      const vReasons = evaluated ? (evaluationResults[policy.id]?.reasons || []) : [];

      return (
        <div
          key={policy.id}
          className={`bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm flex flex-col gap-3 break-words ${vClass}`}
          title={vReasons.length > 0 ? vReasons.join('\n') : undefined}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--theme-text)] truncate">{policy.displayName}</p>
              {policy.description && (
                <p className="text-sm text-[var(--theme-text-secondary)] line-clamp-2 break-words">{policy.description}</p>
              )}
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${stateClass}`}>
                {policy.state === 'reportonly' ? 'report-only' : (policy.state || 'unknown')}
              </span>
              {vLabel && (
                <span className={`px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${vBadge}`}>
                  {vLabel}
                </span>
              )}
            </div>
          </div>
          {vReasons.length > 0 && (
            <p className="text-xs text-[var(--theme-text-secondary)] italic">{vReasons.join(' \u00b7 ')}</p>
          )}

          {(policy.grantControls || policy.sessionControls || policy.authenticationStrength) && (
            <div className="flex flex-wrap gap-2">
              {policy.authenticationStrength && <Chip>Auth strength: {policy.authenticationStrength}</Chip>}
              {policy.grantControls?.map(control => (
                <Chip key={`grant-${policy.id}-${control}`}>Grant: {control}</Chip>
              ))}
              {policy.sessionControls?.map(control => (
                <Chip key={`session-${policy.id}-${control}`}>Session: {control}</Chip>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <SectionLabel label="Assignments" />
              <p className="text-[var(--theme-text)]">
                Users (include): {formatCountList(policy.conditions?.usersInclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Users (exclude): {formatCountList(policy.conditions?.usersExclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Groups (include): {formatCountList(policy.conditions?.groupsInclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Groups (exclude): {formatCountList(policy.conditions?.groupsExclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Roles (include): {formatCountList(policy.conditions?.rolesInclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Roles (exclude): {formatCountList(policy.conditions?.rolesExclude)}
              </p>
            </div>
            <div>
              <SectionLabel label="Apps & Platforms" />
              <p className="text-[var(--theme-text)]">
                Apps (include): {formatCountList(policy.conditions?.applicationsInclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Apps (exclude): {formatCountList(policy.conditions?.applicationsExclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Platforms (include): {formatList(policy.conditions?.platformsInclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Platforms (exclude): {formatList(policy.conditions?.platformsExclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Client types: {formatList(policy.conditions?.clientAppTypes)}
              </p>
            </div>
            <div>
              <SectionLabel label="Locations" />
              <p className="text-[var(--theme-text)]">
                Locations (include): {formatList(policy.conditions?.locationsInclude)}
              </p>
              <p className="text-[var(--theme-text)]">
                Locations (exclude): {formatList(policy.conditions?.locationsExclude)}
              </p>
            </div>
            <div>
              <SectionLabel label="Risk" />
              <p className="text-[var(--theme-text)]">
                User risk: {formatRiskList(policy.conditions?.userRiskLevels)}
              </p>
              <p className="text-[var(--theme-text)]">
                Sign-in risk: {formatRiskList(policy.conditions?.signInRiskLevels)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--theme-text-secondary)]">
            <span>Created: {policy.createdDateTime ? new Date(policy.createdDateTime).toLocaleDateString() : 'Unknown'}</span>
            <span>Updated: {policy.modifiedDateTime ? new Date(policy.modifiedDateTime).toLocaleDateString() : 'Unknown'}</span>
          </div>
        </div>
      );
    })
  ), [filteredPolicies, evaluationResults, evaluated]);

  const verdictCounts = useMemo(() => {
    const counts: Record<EvaluationVerdict, number> = { 'not-evaluated': 0, 'not-applicable': 0, blocked: 0, 'would-block': 0, allowed: 0 };
    if (!evaluated) return counts;
    filteredPolicies.forEach(p => {
      const v = evaluationResults[p.id]?.verdict || 'not-evaluated';
      counts[v] += 1;
    });
    return counts;
  }, [filteredPolicies, evaluationResults, evaluated]);

  const handleIdentitySubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();

    // Debug print of all current form values
    console.log('Identity evaluation submission', {
      identityType: identityType.value,
      identityValue,
      appId,
      platformSelection,
      clientAppSelection,
      trustedLocation,
      deviceJoined,
      deviceCompliant,
      mfaSatisfied,
      authFlow,
      userRisk,
      signInRisk
    });

    const value = identityValue.trim();
    if (!value) {
      setIdentityError('Please enter an identity value.');
      return;
    }

    if (identityType.value === 'objectId' && !isGuid(value)) {
      setIdentityError('Please enter a valid GUID for Object ID.');
      return;
    }

    setIdentityError(null);

    const field = identityType.value === 'upn' ? 'userPrincipalName' : 'id';
    const escapedValue = value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const query = `MATCH (n:GraphObject) WHERE n.${field} = '${escapedValue}' OPTIONAL MATCH (n)-[:MEMBER_OF*..]->(g:GraphGroup) WITH n, collect(distinct g.id) AS groupIds OPTIONAL MATCH (n)-[*..]->(r:GraphRole) RETURN n, groupIds, collect(distinct r.id) AS roleIds`;

    try {
      const result = await neo4jService.executeQuery(query);
      const records = result.records || [];

      if (!records.length) {
        setIdentityError('No matching identity found.');
        console.error(`No matching identity found for ${field} = ${value}`);
        return;
      }

      const record = records[0];
      const node = record.n ?? (record as any)['n'];
      const props = (node as any)?.properties ?? node;
      const displayName = (props as GraphObject)?.displayName || (props as GraphObject)?.id || value;
      const targetId = (props as GraphObject)?.id;

      // Extract group IDs from the query result
      const rawGroupIds = record.groupIds ?? (record as any)['groupIds'] ?? [];
      const memberGroupIds: string[] = (Array.isArray(rawGroupIds) ? rawGroupIds : []).filter(Boolean).map(String);

      // Extract role IDs from the query result
      const rawRoleIds = record.roleIds ?? (record as any)['roleIds'] ?? [];
      const memberRoleIds: string[] = (Array.isArray(rawRoleIds) ? rawRoleIds : []).filter(Boolean).map(String);

      if (!targetId) {
        console.warn('Found identity without an id property; skipping policy evaluation.');
        console.log(`Found ${displayName}`);
        return;
      }

      console.log(`Evaluating policies for ${displayName} (${targetId}), member of ${memberGroupIds.length} group(s), ${memberRoleIds.length} role(s)`);
      if (memberGroupIds.length > 0) {
        console.log('Group memberships:', memberGroupIds);
      }
      if (memberRoleIds.length > 0) {
        console.log('Role assignments:', memberRoleIds);
      }

      const results: Record<string, EvaluationResult> = {};
      normalizedPolicies.forEach(policy => {
        results[policy.id] = evaluatePolicy(
          policy, targetId, memberGroupIds, memberRoleIds, platformSelection, clientAppSelection,
          trustedLocation, deviceJoined, deviceCompliant, mfaSatisfied, authFlow,
          userRisk, signInRisk, appId
        );
      });

      setEvaluationResults(results);
      setEvaluated(true);

      const verdictCounts: Record<string, number> = {};
      Object.values(results).forEach(r => {
        verdictCounts[r.verdict] = (verdictCounts[r.verdict] || 0) + 1;
      });
      console.log('Evaluation results:', verdictCounts);
      Object.entries(results).forEach(([id, r]) => {
        if (r.verdict !== 'not-applicable' && r.verdict !== 'not-evaluated') {
          const name = normalizedPolicies.find(p => p.id === id)?.displayName || id;
          console.log(`  ${r.verdict}: "${name}" \u2014 ${r.reasons.join('; ')}`);
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to query identity.';
      setIdentityError(message);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6 bg-[var(--theme-background-light)] text-[var(--theme-text)] overflow-x-hidden">
      <div className="border border-[var(--theme-border)] rounded-xl p-4 bg-[var(--theme-background)] flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm">
            <p className="text-sm text-[var(--theme-text-secondary)]">Total policies</p>
            <p className="text-2xl font-semibold">{summary.total}</p>
          </div>
          <div className="bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm">
            <p className="text-sm text-[var(--theme-text-secondary)]">Enabled</p>
            <p className="text-2xl font-semibold text-green-600 dark:text-green-400">{summary.enabled}</p>
          </div>
          <div className="bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm">
            <p className="text-sm text-[var(--theme-text-secondary)]">Report-only</p>
            <p className="text-2xl font-semibold text-amber-600 dark:text-amber-300">{summary.reportOnly}</p>
          </div>
          <div className="bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm">
            <p className="text-sm text-[var(--theme-text-secondary)]">Disabled</p>
            <p className="text-2xl font-semibold text-slate-600 dark:text-slate-300">{summary.disabled}</p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div
            className="bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm flex flex-col gap-4 w-full"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span>
                <p className="text-sm font-semibold text-[var(--theme-text)]">Identity Evaluation (Work in Progress)</p>
                <p className="text-xs text-[var(--theme-text-secondary)]">Evaluate policies against a specific user or object</p>
              </span>
            </div>
            <form onSubmit={handleIdentitySubmit} className="flex flex-col gap-4 w-full">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Select
                  type="select"
                  label="Identifier"
                  isFluid
                  selectProps={{
                    options: identityTypeOptions,
                    value: identityType,
                    onChange: option => setIdentityType((option as StateOption) || identityTypeOptions[0]),
                    isSearchable: false
                  }}
                />
                <TextInput
                  label="Value"
                  leadingElement={<UserIconOutline />}
                  className="w-full [&_.ndl-form-item-label]:!w-auto [&_.ndl-form-item-label]:!min-w-0"
                  value={identityValue}
                  onChange={e => setIdentityValue(e.target.value)}
                  htmlAttributes={{ type: identityType.value === 'upn' ? 'email' : 'search' }}
                  style={{ border: 'none' }}
                />
              </div>

              <TextInput
                label="Application (App ID)"
                className="w-full md:w-1/2 [&_.ndl-form-item-label]:!w-auto [&_.ndl-form-item-label]:!min-w-0"
                value={appId}
                onChange={e => setAppId(e.target.value)}
                htmlAttributes={{ type: 'search', placeholder: 'e.g. 00000003-0000-0000-c000-000000000000' }}
                style={{ border: 'none' }}
              />

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <fieldset className="flex flex-col gap-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-background-light)]">
                  <Typography variant="label" className="text-[var(--theme-text)] p-2">Platforms</Typography>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pl-2 pb-2">
                    {platformOptions.map(option => (
                      <Radio
                        key={option.value}
                        label={option.label}
                        isChecked={platformSelection === option.value}
                        onChange={() => handlePlatformChange(option.value)}
                        htmlAttributes={{ name: 'platform' }}
                      />
                    ))}
                  </div>
                </fieldset>

                <fieldset className="flex flex-col gap-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-background-light)] p-4">
                  <Typography variant="label" className="text-[var(--theme-text)] p-2">Client Apps</Typography>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pl-2 pb-2">
                    {clientAppOptions.map(option => (
                      <Radio
                        key={option.value}
                        label={option.label}
                        isChecked={clientAppSelection === option.value}
                        onChange={() => handleClientAppChange(option.value)}
                        htmlAttributes={{ name: 'clientApp' }}
                      />
                    ))}
                  </div>
                </fieldset>
              </div>

              <fieldset className="flex flex-col gap-3 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-background-light)] p-4">
                <Typography variant="label" className="text-[var(--theme-text)] p-2">Additional Options</Typography>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 pl-2 pb-2 pr-2">
                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
                    <Typography variant="label" className="text-[var(--theme-text)]">Trusted Location</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="True"
                        isChecked={trustedLocation === true}
                        onChange={() => setTrustedLocation(true)}
                        htmlAttributes={{ name: 'trustedLocation' }}
                      />
                      <Radio
                        label="False"
                        isChecked={trustedLocation === false}
                        onChange={() => setTrustedLocation(false)}
                        htmlAttributes={{ name: 'trustedLocation' }}
                      />
                      <Radio
                        label="N/A"
                        isChecked={trustedLocation === null}
                        onChange={() => setTrustedLocation(null)}
                        htmlAttributes={{ name: 'trustedLocation' }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
                    <Typography variant="label" className="text-[var(--theme-text)]">Device Entra/Hybrid Joined</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="True"
                        isChecked={deviceJoined === true}
                        onChange={() => setDeviceJoined(true)}
                        htmlAttributes={{ name: 'deviceJoined' }}
                      />
                      <Radio
                        label="False"
                        isChecked={deviceJoined === false}
                        onChange={() => setDeviceJoined(false)}
                        htmlAttributes={{ name: 'deviceJoined' }}
                      />
                      <Radio
                        label="N/A"
                        isChecked={deviceJoined === null}
                        onChange={() => setDeviceJoined(null)}
                        htmlAttributes={{ name: 'deviceJoined' }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
                    <Typography variant="label" className="text-[var(--theme-text)]">Device Compliant</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="True"
                        isChecked={deviceCompliant === true}
                        onChange={() => setDeviceCompliant(true)}
                        htmlAttributes={{ name: 'deviceCompliant' }}
                      />
                      <Radio
                        label="False"
                        isChecked={deviceCompliant === false}
                        onChange={() => setDeviceCompliant(false)}
                        htmlAttributes={{ name: 'deviceCompliant' }}
                      />
                      <Radio
                        label="N/A"
                        isChecked={deviceCompliant === null}
                        onChange={() => setDeviceCompliant(null)}
                        htmlAttributes={{ name: 'deviceCompliant' }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
                    <Typography variant="label" className="text-[var(--theme-text)]">MFA Satisfied</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="True"
                        isChecked={mfaSatisfied === true}
                        onChange={() => setMfaSatisfied(true)}
                        htmlAttributes={{ name: 'mfaSatisfied' }}
                      />
                      <Radio
                        label="False"
                        isChecked={mfaSatisfied === false}
                        onChange={() => setMfaSatisfied(false)}
                        htmlAttributes={{ name: 'mfaSatisfied' }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
                    <Typography variant="label" className="text-[var(--theme-text)]">Authentication Flow</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="Auth Transfer"
                        isChecked={authFlow === 'authTransfer'}
                        onChange={() => setAuthFlow('authTransfer')}
                        htmlAttributes={{ name: 'authFlow' }}
                      />
                      <Radio
                        label="Device Code Flow"
                        isChecked={authFlow === 'deviceCode'}
                        onChange={() => setAuthFlow('deviceCode')}
                        htmlAttributes={{ name: 'authFlow' }}
                      />
                      <Radio
                        label="N/A"
                        isChecked={authFlow === null}
                        onChange={() => setAuthFlow(null)}
                        htmlAttributes={{ name: 'authFlow' }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
                    <Typography variant="label" className="text-[var(--theme-text)]">User Risk</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="High"
                        isChecked={userRisk === 'high'}
                        onChange={() => setUserRisk('high')}
                        htmlAttributes={{ name: 'userRisk' }}
                      />
                      <Radio
                        label="Medium"
                        isChecked={userRisk === 'medium'}
                        onChange={() => setUserRisk('medium')}
                        htmlAttributes={{ name: 'userRisk' }}
                      />
                      <Radio
                        label="Low"
                        isChecked={userRisk === 'low'}
                        onChange={() => setUserRisk('low')}
                        htmlAttributes={{ name: 'userRisk' }}
                      />
                      <Radio
                        label="N/A"
                        isChecked={userRisk === null}
                        onChange={() => setUserRisk(null)}
                        htmlAttributes={{ name: 'userRisk' }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border border-[var(--theme-border)] bg-[var(--theme-background)] p-3 sm:col-span-2 xl:col-span-1">
                    <Typography variant="label" className="text-[var(--theme-text)]">Sign-In Risk</Typography>
                    <div className="flex flex-wrap gap-3">
                      <Radio
                        label="High"
                        isChecked={signInRisk === 'high'}
                        onChange={() => setSignInRisk('high')}
                        htmlAttributes={{ name: 'signInRisk' }}
                      />
                      <Radio
                        label="Medium"
                        isChecked={signInRisk === 'medium'}
                        onChange={() => setSignInRisk('medium')}
                        htmlAttributes={{ name: 'signInRisk' }}
                      />
                      <Radio
                        label="Low"
                        isChecked={signInRisk === 'low'}
                        onChange={() => setSignInRisk('low')}
                        htmlAttributes={{ name: 'signInRisk' }}
                      />
                      <Radio
                        label="None"
                        isChecked={signInRisk === 'none'}
                        onChange={() => setSignInRisk('none')}
                        htmlAttributes={{ name: 'signInRisk' }}
                      />
                      <Radio
                        label="N/A"
                        isChecked={signInRisk === null}
                        onChange={() => setSignInRisk(null)}
                        htmlAttributes={{ name: 'signInRisk' }}
                      />
                    </div>
                  </div>
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="min-h-[20px] text-sm text-red-600">
                  {identityError || ''}
                </span>
                <div className="flex items-center gap-3">
                  {evaluated && (
                    <label className="flex items-center gap-1.5 text-sm text-[var(--theme-text)] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hideNotApplicable}
                        onChange={(e) => setHideNotApplicable(e.target.checked)}
                        className="accent-blue-600"
                      />
                      Hide N/A
                    </label>
                  )}
                  {evaluated && (
                    <FilledButton type="button" onClick={() => { setEvaluated(false); setEvaluationResults({}); setHideNotApplicable(false); }}>
                      Clear
                    </FilledButton>
                  )}
                  <FilledButton type="submit">
                    Evaluate
                  </FilledButton>
                </div>
              </div>
            </form>
          </div>

          <div className="h-px w-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />

          <div className="bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-xl p-4 shadow-sm flex flex-col gap-4 w-full max-w-3xl">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm font-semibold text-[var(--theme-text)]">Policy filters</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="md:col-span-1">
                <Select
                  type="select"
                  label="State"
                  isFluid
                  selectProps={{
                    options: stateOptions,
                    value: stateFilter,
                    onChange: option => setStateFilter((option as StateOption) || stateOptions[0]),
                    isSearchable: false
                  }}
                />
              </div>
              <div className="md:col-span-2">
                <TextInput
                  label="Search policies"
                  placeholder="Search by name or description"
                  className="w-full"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  htmlAttributes={{ type: 'search' }}
                  style={{ border: 'none' }}
                />
              </div>
            </div>
          </div>
        </div>
      </div >

      {error && (
        <Banner variant="danger" isCloseable={false}>
          <Banner.Header>Failed to load policies</Banner.Header>
          <Banner.Description>{error}</Banner.Description>
        </Banner>
      )}

      {
        loading ? (
          <div className="flex justify-center items-center py-12">
            <LoadingSpinner size="large" />
          </div>
        ) : (
          <>
            {evaluated && (
              <div className="flex flex-wrap items-center gap-4 mb-2 text-sm text-[var(--theme-text)]">
                <span className="font-semibold">Evaluation:</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" /> Blocked ({verdictCounts.blocked})</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" /> Would Block ({verdictCounts['would-block']})</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" /> Allowed ({verdictCounts.allowed})</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-slate-300 dark:bg-slate-600 inline-block" /> Not Applicable ({verdictCounts['not-applicable']})</span>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {policyCards}
            </div>

            {filteredPolicies.length === 0 && !error && (
              <div className="text-center text-[var(--theme-text-secondary)] py-12">
                No conditional access policies match your filters.
              </div>
            )}
          </>
        )
      }
    </div >
  );
};
