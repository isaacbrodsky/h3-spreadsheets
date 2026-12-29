// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Generates the files that describe the functions to LibreOffice Calc from
// the function table. The implementations are in Python, in `python`.

import { REPOSITORY } from '../build/bundle.ts';
import type { FunctionDef, Param } from '../core/definition.ts';
import { functions } from '../functions/index.ts';

const PREFIX = 'H3_';

/**
 * The UNO module of the add-in, which is also the extension's identifier.
 *
 * In a saved spreadsheet, the name of a function is `SERVICE` and the method,
 * in upper case: H3_GRID_DISK is saved as
 * COM.ISAACBRODSKY.H3SPREADSHEETS.FUNCTIONS.GRIDDISK. If any part of that
 * changes, the formulas in spreadsheets that are already saved stop working.
 */
const MODULE = 'com.isaacbrodsky.h3spreadsheets';
const INTERFACE = 'XFunctions';
const SERVICE = `${MODULE}.Functions`;

/** Converts a name to camel case. UNO names cannot have underscores. */
export function camelCase(name: string): string {
  return name
    .toLowerCase()
    .replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Every parameter is an `any`, which takes a value or a range, and which can
 * be omitted. Calc passes a repeating parameter as a sequence. The Python
 * runtime checks the values.
 */
function idlParam(param: Param): string {
  const type = param.repeating ? 'sequence< any >' : 'any';
  return `[in] ${type} ${camelCase(param.name)}`;
}

/** Generates the UNO interface of the add-in. Every result is a range. */
export function idl(defs: readonly FunctionDef[]): string {
  const modules = MODULE.split('.');
  return [
    ...modules.map((name) => `module ${name} {`),
    `interface ${INTERFACE} : com::sun::star::uno::XInterface {`,
    ...defs.map(
      (def) =>
        `  sequence< sequence< any > > ${camelCase(def.name)}(${def.params.map(idlParam).join(', ')});`,
    ),
    '};',
    `service Functions : ${INTERFACE};`,
    ...modules.map(() => '};'),
    '',
  ].join('\n');
}

function prop(name: string, value: string, localized = true): string {
  const lang = localized ? ' xml:lang="en-US"' : '';
  return `<prop oor:name="${name}"><value${lang}>${escapeXml(value)}</value></prop>`;
}

function functionNode(def: FunctionDef): string {
  const name = PREFIX + def.name;
  return [
    `<node oor:name="${camelCase(def.name)}" oor:op="replace">`,
    prop('DisplayName', name),
    prop('Description', def.description),
    prop('Category', 'Add-In', false),
    prop('CompatibilityName', name),
    '<node oor:name="Parameters">',
    ...def.params.map((param) =>
      [
        `<node oor:name="${camelCase(param.name)}" oor:op="replace">`,
        prop('DisplayName', param.name),
        prop('Description', param.description),
        '</node>',
      ].join(''),
    ),
    '</node>',
    '</node>',
  ].join('\n');
}

/** Generates the names and help text that Calc shows. */
export function calcAddIns(defs: readonly FunctionDef[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<oor:component-data xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" oor:name="CalcAddIns" oor:package="org.openoffice.Office">
<node oor:name="AddInInfo">
<node oor:name="${SERVICE}" oor:op="replace">
<node oor:name="AddInFunctions">
${defs.map(functionNode).join('\n')}
</node>
</node>
</node>
</oor:component-data>
`;
}

/** Describes the functions and their parameters to the Python runtime. */
export function signatures(defs: readonly FunctionDef[]) {
  return {
    service: SERVICE,
    interface: `${MODULE}.${INTERFACE}`,
    functions: defs.map((def) => ({
      name: def.name,
      method: camelCase(def.name),
      shape: def.returns.shape,
      params: def.params.map((param) => ({
        name: param.name,
        type: param.type,
        optional: param.optional ?? false,
        repeating: param.repeating ?? false,
      })),
    })),
  };
}

/** Lists the parts of the extension that LibreOffice registers. */
const MANIFEST = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="http://openoffice.org/2001/manifest">
<manifest:file-entry manifest:full-path="h3.rdb" manifest:media-type="application/vnd.sun.star.uno-typelibrary;type=RDB"/>
<manifest:file-entry manifest:full-path="addin.py" manifest:media-type="application/vnd.sun.star.uno-component;type=Python"/>
<manifest:file-entry manifest:full-path="CalcAddIns.xcu" manifest:media-type="application/vnd.sun.star.configuration-data"/>
</manifest:manifest>
`;

function description(version: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<description xmlns="http://openoffice.org/extensions/description/2006" xmlns:xlink="http://www.w3.org/1999/xlink">
<identifier value="${MODULE}"/>
<version value="${escapeXml(version)}"/>
<display-name><name lang="en">H3 functions for Calc</name></display-name>
<publisher><name xlink:href="${REPOSITORY}" lang="en">h3-spreadsheets</name></publisher>
<extension-description><src xlink:href="description.txt" lang="en"/></extension-description>
</description>
`;
}

/** The text that the extension manager shows. */
const DESCRIPTION = `Adds functions to Calc for H3, which divides the world into a grid of hexagonal cells. The functions find the cell at a latitude and longitude, the neighbors, area and outline of a cell, and the cells in a polygon.

For example, =H3_LATLNG_TO_CELL(37.7759; -122.418; 9) gives 8928308280fffff.
`;

/** Generates the files. Each key is a path in the extension. */
export function generate(version: string): Record<string, string> {
  return {
    'h3.idl': idl(functions),
    'CalcAddIns.xcu': calcAddIns(functions),
    'functions.json': JSON.stringify(signatures(functions), null, 2) + '\n',
    'description.xml': description(version),
    'description.txt': DESCRIPTION,
    'META-INF/manifest.xml': MANIFEST,
  };
}
