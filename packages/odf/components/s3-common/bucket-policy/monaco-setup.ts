/**
 * Configure @monaco-editor/react to use the locally bundled monaco-editor package
 * instead of loading from the jsDelivr CDN. Required for disconnected / air-gapped
 * OpenShift clusters (DFBUGS-10635).
 *
 * Import this module for its side effect before mounting PatternFly CodeEditor.
 */
import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';

loader.config({ monaco });
