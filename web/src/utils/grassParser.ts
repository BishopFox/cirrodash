/**
 * Parser for Neo4j GraSS (Graph Style Sheet) files.
 *
 * GraSS format example:
 *   node { color: #A5ABB6; diameter: 50px; }
 *   node.Person { color: #4C8BF5; caption: '{name}'; }
 *   relationship { color: #A5ABB6; shaft-width: 1px; }
 *   relationship.ACTED_IN { color: #F5A623; }
 */

export interface GrassNodeStyle {
  color?: string;
  'border-color'?: string;
  'border-width'?: string;
  'text-color-internal'?: string;
  'text-color-external'?: string;
  'font-size'?: string;
  diameter?: string;
  caption?: string;
}

export interface GrassRelStyle {
  color?: string;
  'shaft-width'?: string;
  'text-color-internal'?: string;
  'text-color-external'?: string;
  'font-size'?: string;
  caption?: string;
}

export interface GrassStylesheet {
  node: GrassNodeStyle;
  nodeByLabel: Record<string, GrassNodeStyle>;
  relationship: GrassRelStyle;
  relationshipByType: Record<string, GrassRelStyle>;
}

/**
 * Parse a GraSS stylesheet string into a structured object.
 */
export function parseGrass(text: string): GrassStylesheet {
  const result: GrassStylesheet = {
    node: {},
    nodeByLabel: {},
    relationship: {},
    relationshipByType: {},
  };

  // Remove comments (// and /* */)
  const cleaned = text
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  // Find rule blocks using brace-depth counting to handle } inside values like '{displayName}'
  const selectorRegex = /(node|relationship)(\.[^\s{]+)?\s*\{/g;
  let match: RegExpExecArray | null;

  while ((match = selectorRegex.exec(cleaned)) !== null) {
    const type = match[1];
    const qualifier = match[2]?.slice(1);
    const bodyStart = match.index + match[0].length;

    // Count brace depth to find the matching closing brace
    let depth = 1;
    let i = bodyStart;
    while (i < cleaned.length && depth > 0) {
      if (cleaned[i] === '{') depth++;
      else if (cleaned[i] === '}') depth--;
      i++;
    }
    if (depth !== 0) continue;

    const body = cleaned.slice(bodyStart, i - 1);
    const props = parseProperties(body);

    if (type === 'node') {
      if (qualifier) {
        result.nodeByLabel[qualifier] = { ...result.nodeByLabel[qualifier], ...props };
      } else {
        result.node = { ...result.node, ...props };
      }
    } else {
      if (qualifier) {
        result.relationshipByType[qualifier] = { ...result.relationshipByType[qualifier], ...props };
      } else {
        result.relationship = { ...result.relationship, ...props };
      }
    }
  }

  return result;
}

function parseProperties(body: string): Record<string, string> {
  const props: Record<string, string> = {};
  // Split on semicolons, handle values that may contain semicolons inside quotes
  const entries = body.split(';');

  for (const entry of entries) {
    const trimmed = entry.trim();
    if (!trimmed) continue;

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;

    const key = trimmed.slice(0, colonIdx).trim();
    let value = trimmed.slice(colonIdx + 1).trim();

    // Remove surrounding quotes
    if ((value.startsWith("'") && value.endsWith("'")) ||
        (value.startsWith('"') && value.endsWith('"'))) {
      value = value.slice(1, -1);
    }

    props[key] = value;
  }

  return props;
}

/**
 * Extract the caption property template from a GraSS style.
 * GraSS captions use {propertyName} for nodes and <type> for relationships.
 * Returns a function that resolves the caption from properties.
 */
export function getCaptionResolver(
  captionTemplate: string | undefined,
  fallback: (props: Record<string, any>) => string
): (props: Record<string, any>, relType?: string) => string {
  if (!captionTemplate) return fallback;

  return (props: Record<string, any>, relType?: string) => {
    if (captionTemplate === '<type>') return relType || '';

    // Replace {property} placeholders
    return captionTemplate.replace(/\{(\w+)\}/g, (_, key) => {
      const val = props[key];
      if (val === null || val === undefined) return '';
      return String(val);
    });
  };
}

/**
 * Parse a diameter string like "50px" into a numeric size.
 */
export function parseDiameter(diameter: string | undefined): number | undefined {
  if (!diameter) return undefined;
  const num = parseFloat(diameter);
  return isNaN(num) ? undefined : num / 2; // NVL uses radius-like size, GraSS uses diameter
}

/**
 * Parse a shaft-width string like "2px" into a numeric width.
 */
export function parseWidth(width: string | undefined): number | undefined {
  if (!width) return undefined;
  const num = parseFloat(width);
  return isNaN(num) ? undefined : num;
}
