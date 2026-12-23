import * as React from 'react';
import { useExistingFileSystemNames } from '@odf/core/components/create-storage-system/external-systems/common/useResourceNameValidation';
import {
  filterUsedDiscoveredDevices,
  getDiscoveredDeviceKey,
  getEffectiveLocalClusterRole,
  getTolerationsFromNodes,
} from '@odf/core/components/utils';
import { IBM_SCALE_NAMESPACE } from '@odf/core/constants';
import { DiscoveredDevice, LocalDiskKind } from '@odf/core/types/scale';
import {
  PageHeading,
  useCustomTranslation,
  ButtonBar,
  TextInputWithFieldRequirements,
  LocalDiskModel,
  TechPreviewBadge,
} from '@odf/shared';
import { useK8sWatchResource } from '@openshift-console/dynamic-plugin-sdk';
import * as _ from 'lodash-es';
import { useNavigate } from 'react-router';
import {
  Form,
  FormGroup,
  FormSection,
  ActionGroup,
  Button,
  Alert,
  AlertVariant,
  ButtonType,
  ButtonVariant,
  FormHelperText,
  HelperText,
  HelperTextItem,
  Checkbox,
  Content,
  ContentVariants,
} from '@patternfly/react-core';
import { useIsLocalClusterConfigured } from '../common/hooks';
import {
  IncludeControlPlaneCheckbox,
  SANNodesSection,
} from '../common/NodesSection';
import type { ExternalKMMRegistryConfig } from '../common/payload';
import {
  configureMetricsNamespaceLabels,
  createScaleLocalClusterPayload,
  labelNodes,
} from '../common/payload';
import { getOptimalResourceRequests } from '../common/utils';
import { ExternalRegistryFormSection } from './ExternalRegistryFormSection';
import { LUNsTable } from './LUNsTable';
import {
  createCSIDriver,
  createLocalDisks,
  createLocalFileSystem,
} from './payload';
import { initialComponentState, SANSystemComponentState } from './types';
import { useDeviceFinder } from './useDeviceFinder';
import useSANSystemFormValidation from './useFormValidation';
import {
  testRegistryConnection,
  usePersistentRegistryCheck,
} from './usePersistentRegistryCheck';

type CreateSANSystemFormProps = {
  componentState: SANSystemComponentState;
  setComponentState: React.Dispatch<
    React.SetStateAction<SANSystemComponentState>
  >;
};

const CreateSANSystemForm: React.FC<CreateSANSystemFormProps> = ({
  componentState,
  setComponentState,
}) => {
  const { t } = useCustomTranslation();
  const navigate = useNavigate();
  const [error, setError] = React.useState<string>('');
  const [loading, setLoading] = React.useState(false);
  const [includeControlPlane, setIncludeControlPlane] = React.useState(false);
  const [enableStretchCluster, setEnableStretchCluster] = React.useState(false);

  const localCluster = useIsLocalClusterConfigured();
  const isLocalClusterConfigured = !_.isEmpty(localCluster);

  const [disks] = useK8sWatchResource<LocalDiskKind[]>({
    groupVersionKind: {
      group: LocalDiskModel.apiGroup,
      version: LocalDiskModel.apiVersion,
      kind: LocalDiskModel.kind,
    },
    isList: true,
  });

  const existingFileSystemNames = useExistingFileSystemNames();

  const [
    hasPersistentRegistry,
    hasPersistentRegistryLoaded,
    hasPersistentRegistryError,
  ] = usePersistentRegistryCheck();

  const showRegistrySection =
    !hasPersistentRegistry &&
    hasPersistentRegistryLoaded &&
    !hasPersistentRegistryError;

  const {
    fieldRequirements,
    control,
    formState: { isSubmitted },
    watch,
    getValues,
  } = useSANSystemFormValidation(existingFileSystemNames, showRegistrySection);

  const selectedNodes = componentState.selectedNodes;

  // Resolve the Arbiter role live (never stored) from the current stretch toggle
  // so discovery and submission labeling agree on each node's role. Arbiter-zone
  // nodes must be excluded from disk discovery and labeled `arbiter-node`, not
  // treated as disk nodes (a stored `Disk` override set before stretch was
  // enabled would otherwise leak an arbiter node into LUN discovery).
  const effectiveSelectedNodes = React.useMemo(
    () =>
      selectedNodes.map((node) => ({
        ...node,
        localClusterRole: getEffectiveLocalClusterRole(
          node,
          enableStretchCluster
        ),
      })),
    [selectedNodes, enableStretchCluster]
  );

  const { sharedDevices, deviceFinderLoading } = useDeviceFinder(
    effectiveSelectedNodes
  );

  // Watch form fields
  const lunGroupName = watch('lunGroupName');
  const imageRegistryUrl = watch('imageRegistryUrl');
  const imageRepositoryName = watch('imageRepositoryName');
  const secretKey = watch('secretKey');

  const registryFieldsValid = !showRegistrySection
    ? true
    : hasPersistentRegistry
      ? !!(imageRegistryUrl && imageRepositoryName)
      : !!secretKey;

  const hasLunGroupName = !!lunGroupName;
  const hasSelectedLUNs = componentState.selectedLUNs.size > 0;
  const lunGroupValid =
    (hasLunGroupName && hasSelectedLUNs) ||
    (!hasLunGroupName && !hasSelectedLUNs);

  const isFormValid = !!(
    registryFieldsValid &&
    componentState.selectedNodes.length > 0 &&
    lunGroupValid
  );

  const filteredSharedDevices = filterUsedDiscoveredDevices(
    sharedDevices,
    disks
  );

  const onCreate = React.useCallback(async () => {
    setLoading(true);
    setError('');
    const values = getValues();
    const hasImageRegistry =
      !!values.imageRegistryUrl && !!values.imageRepositoryName;
    if (showRegistrySection) {
      const registryConnectionResult = await testRegistryConnection(
        values.imageRegistryUrl,
        values.imageRepositoryName,
        values.secretKey,
        IBM_SCALE_NAMESPACE
      );
      if (!registryConnectionResult.ok) {
        setError(registryConnectionResult.error);
        setLoading(false);
        return;
      }
    }
    const mappedLuns: DiscoveredDevice[] = sharedDevices.filter((lun) =>
      componentState.selectedLUNs.has(getDiscoveredDeviceKey(lun))
    );
    const { cpuRequest, memoryRequest } = getOptimalResourceRequests(
      componentState.selectedNodes
    );
    try {
      if (!isLocalClusterConfigured) {
        // Reuse the effective-role nodes used for discovery so the node-role label
        // always matches what the table displays (Arbiter derived live).
        await labelNodes(effectiveSelectedNodes, true, true)();
        const buildExternalKmmRegistry = ():
          ExternalKMMRegistryConfig | undefined => {
          const config: ExternalKMMRegistryConfig = {
            secretKey: values.secretKey || '',
          };
          if (hasImageRegistry) {
            config.imageRegistryUrl = values.imageRegistryUrl;
            config.imageRepositoryName = values.imageRepositoryName;
          }
          if (values.caCertificateSecret) {
            config.caCertificateSecret = values.caCertificateSecret;
          }
          if (values.privateKeySecret) {
            config.privateKeySecret = values.privateKeySecret;
          }
          return config;
        };
        const externalKmmRegistry = buildExternalKmmRegistry();
        await createScaleLocalClusterPayload(
          externalKmmRegistry,
          false,
          true,
          cpuRequest.toString(),
          memoryRequest,
          getTolerationsFromNodes(componentState.selectedNodes),
          // PM/GUI selectors only match nodes labelled per zone, so skip them
          // when none of the selected nodes has a zone.
          effectiveSelectedNodes.some((node) => !!node.zone)
        )();
        await createCSIDriver();
        await configureMetricsNamespaceLabels();
      }
      if (lunGroupName && mappedLuns.length > 0) {
        const localDisks = await createLocalDisks(mappedLuns, t);
        await createLocalFileSystem(lunGroupName, localDisks, t);
      }
      navigate('/odf/external-systems');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('An error occurred while creating the SAN system')
      );
    } finally {
      setLoading(false);
    }
  }, [
    getValues,
    showRegistrySection,
    sharedDevices,
    componentState.selectedNodes,
    componentState.selectedLUNs,
    effectiveSelectedNodes,
    isLocalClusterConfigured,
    lunGroupName,
    navigate,
    t,
  ]);

  return (
    <Form>
      <FormSection title={t('General configuration')}>
        <FormGroup label={t('Connection name')} fieldId="connectionName">
          <div data-test="san-connection-name">{t('SAN-based storage')}</div>
        </FormGroup>
        <div className="pf-v6-u-w-50">
          <ExternalRegistryFormSection
            control={control}
            fieldRequirements={fieldRequirements}
            showImageRegistryFields={showRegistrySection}
          />
        </div>
        <FormGroup label={t('Local cluster nodes')} isRequired>
          <Content component={ContentVariants.p}>
            {t('Select at least 3 nodes for the local cluster.')}
          </Content>
          <IncludeControlPlaneCheckbox
            isChecked={includeControlPlane || enableStretchCluster}
            isDisabled={
              isLocalClusterConfigured ||
              (enableStretchCluster && !includeControlPlane)
            }
            onChange={(_event, checked) => setIncludeControlPlane(checked)}
            className="pf-v6-u-mb-md"
          />
          <Checkbox
            id="stretch-cluster"
            label={
              <>
                {t('Stretch cluster')}
                <span className="pf-v6-u-ml-sm">
                  <TechPreviewBadge />
                </span>
              </>
            }
            isChecked={enableStretchCluster}
            isDisabled={isLocalClusterConfigured}
            onChange={(_event, checked) => setEnableStretchCluster(checked)}
            className="pf-v6-u-mb-md"
          />
          <SANNodesSection
            isDisabled={isLocalClusterConfigured}
            selectedNodes={componentState.selectedNodes}
            setSelectedNodes={(nodes) =>
              setComponentState((prev) => ({ ...prev, selectedNodes: nodes }))
            }
            includeControlPlane={includeControlPlane}
            enableStretchCluster={enableStretchCluster}
          />
        </FormGroup>
      </FormSection>
      <FormSection title={t('LUN group details')}>
        <FormHelperText>
          <HelperText>
            <HelperTextItem>
              {t(
                'Optionally select one or more of the shared LUNs accessible from all the selected local nodes above to create a LUN group.'
              )}
            </HelperTextItem>
          </HelperText>
        </FormHelperText>
        <TextInputWithFieldRequirements
          control={control}
          fieldRequirements={fieldRequirements.lunGroupName}
          popoverProps={{
            headerContent: t('LUN group name requirements'),
            footerContent: `${t('Example')}: lun-group-a`,
          }}
          formGroupProps={{
            label: t('Name'),
            fieldId: 'lunGroupName',
            className: 'pf-v6-u-w-50',
          }}
          textInputProps={{
            id: 'lunGroupName',
            name: 'lunGroupName',
            type: 'text',
            'data-test': 'lun-group-name',
          }}
        />
        <FormGroup label={t('LUNs')}>
          <LUNsTable
            luns={filteredSharedDevices}
            selectedLUNs={componentState.selectedLUNs}
            onLUNSelect={(selectedLUNs) =>
              setComponentState((prev) => ({ ...prev, selectedLUNs }))
            }
            loaded={!deviceFinderLoading}
          />
        </FormGroup>
      </FormSection>
      {!isFormValid && isSubmitted && (
        <Alert
          variant={AlertVariant.danger}
          isInline
          title={t('Address form errors to proceed')}
        />
      )}
      <ButtonBar errorMessage={error}>
        <ActionGroup className="pf-v6-c-form">
          <Button
            variant={ButtonVariant.primary}
            isDisabled={loading || !isFormValid}
            isLoading={loading}
            data-test="connect-and-create-san-system"
            onClick={onCreate}
          >
            {t('Connect and create')}
          </Button>
          <Button
            onClick={() => navigate(-1)}
            type={ButtonType.button}
            variant={ButtonVariant.secondary}
          >
            {t('Cancel')}
          </Button>
        </ActionGroup>
      </ButtonBar>
    </Form>
  );
};

export const CreateSANSystem: React.FC = () => {
  const [componentState, setComponentState] =
    React.useState<SANSystemComponentState>(initialComponentState);
  const { t } = useCustomTranslation();

  return (
    <>
      <PageHeading
        title={t('Connect Storage Area Network')}
        hasUnderline={false}
        breadcrumbs={[
          {
            name: t('External Systems'),
            path: '/odf/external-systems',
          },
          {
            name: t('Connect Storage Area Network'),
            path: '/odf/external-systems/san/~create',
          },
        ]}
      >
        {t(
          'Use groups of shared LUNs from local cluster nodes to create StorageClasses with Fusion Access for SAN.'
        )}
      </PageHeading>
      <div className="odf-m-pane__body">
        <CreateSANSystemForm
          componentState={componentState}
          setComponentState={setComponentState}
        />
      </div>
    </>
  );
};

export default CreateSANSystem;
