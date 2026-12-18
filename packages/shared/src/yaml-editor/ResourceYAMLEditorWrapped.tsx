import * as React from 'react';
import {
  ResourceYAMLEditor,
  ResourceYAMLEditorProps,
} from '@openshift-console/dynamic-plugin-sdk';
import { useResourceYAMLEditorCancelNavigation } from './useResourceYAMLEditorCancelNavigation';

type ResourceYAMLEditorWrappedProps = ResourceYAMLEditorProps & {
  cancelRedirectURL?: string;
};

export const ResourceYAMLEditorWrapped: React.FC<
  ResourceYAMLEditorWrappedProps
> = ({ cancelRedirectURL, ...props }) => {
  useResourceYAMLEditorCancelNavigation(cancelRedirectURL);
  return <ResourceYAMLEditor {...props} />;
};
