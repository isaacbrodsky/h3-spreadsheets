// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Generates manifest.xml for the Excel add-in: where its files are, and
// the namespace of its functions. The add-in has only functions, with no
// task pane or ribbon button.

import { REPOSITORY } from '../build/bundle.ts';

/** The ID of the add-in in Office. Never change it. */
const ID = '99371cdb-6f35-4059-8060-cbf5a89e30ee';

/** The namespace of the functions in Excel, as in H3GEO.LATLNG_TO_CELL. */
export const NAMESPACE = 'H3GEO';

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Returns the text of manifest.xml. `baseUrl` is the HTTPS URL that the
 * add-in's files are served from, and `version` is the package version,
 * such as 1.2.3.
 */
export function manifest({
  baseUrl,
  version,
}: {
  baseUrl: string;
  version: string;
}): string {
  const url = (file: string): string => escape(new URL(file, baseUrl).href);
  // Office versions have four parts, so add a fourth.
  const officeVersion = `${version.split('-')[0]}.0`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
  xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="TaskPaneApp">
  <Id>${ID}</Id>
  <Version>${escape(officeVersion)}</Version>
  <ProviderName>Isaac Brodsky</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="H3 Functions" />
  <Description DefaultValue="Functions for H3, the hexagonal hierarchical geospatial indexing system." />
  <SupportUrl DefaultValue="${escape(REPOSITORY)}" />
  <Hosts>
    <Host Name="Workbook" />
  </Hosts>
  <Requirements>
    <Sets DefaultMinVersion="1.1">
      <Set Name="CustomFunctionsRuntime" MinVersion="1.2" />
    </Sets>
  </Requirements>
  <DefaultSettings>
    <SourceLocation DefaultValue="${url('functions.html')}" />
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Hosts>
      <Host xsi:type="Workbook">
        <AllFormFactors>
          <ExtensionPoint xsi:type="CustomFunctions">
            <Script>
              <SourceLocation resid="Functions.Script.Url" />
            </Script>
            <Page>
              <SourceLocation resid="Functions.Page.Url" />
            </Page>
            <Metadata>
              <SourceLocation resid="Functions.Metadata.Url" />
            </Metadata>
            <Namespace resid="Functions.Namespace" />
          </ExtensionPoint>
        </AllFormFactors>
      </Host>
    </Hosts>
    <Resources>
      <bt:Urls>
        <bt:Url id="Functions.Script.Url" DefaultValue="${url('functions.js')}" />
        <bt:Url id="Functions.Metadata.Url" DefaultValue="${url('functions.json')}" />
        <bt:Url id="Functions.Page.Url" DefaultValue="${url('functions.html')}" />
      </bt:Urls>
      <bt:ShortStrings>
        <bt:String id="Functions.Namespace" DefaultValue="${NAMESPACE}" />
      </bt:ShortStrings>
    </Resources>
  </VersionOverrides>
</OfficeApp>
`;
}
