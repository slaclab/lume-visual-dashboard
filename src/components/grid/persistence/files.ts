import { parse, stringify, YAMLParseError } from 'yaml';
import { type LayoutDocument, LayoutError, type LayoutMeta, parseLayout } from './document';

/** YAML for an export file or a bundled default. */
export const layoutToYaml = (layout: LayoutDocument) => stringify(layout);

/** Reads a YAML (or JSON, which is valid YAML) layout file; see `parseLayout`. */
export function parseLayoutText(text: string, fallback: Partial<LayoutMeta> = {}) {
  let raw: unknown;
  try {
    raw = parse(text);
  } catch (error) {
    throw new LayoutError(
      error instanceof YAMLParseError
        ? `The file is not valid YAML: ${error.message}`
        : String(error)
    );
  }
  return parseLayout(raw, fallback);
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const layoutFileName = ({ modelId, mode, name }: LayoutDocument) =>
  `${[modelId, mode, slug(name)].filter(Boolean).join('-')}.yaml`;

/** Saves the layout as a YAML file through the browser's download. */
export function downloadLayout(layout: LayoutDocument) {
  const url = URL.createObjectURL(new Blob([layoutToYaml(layout)], { type: 'application/yaml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = layoutFileName(layout);
  link.click();
  URL.revokeObjectURL(url);
}
