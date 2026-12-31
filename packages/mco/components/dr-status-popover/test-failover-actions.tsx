import * as React from 'react';
import { MANAGED_CLUSTER_CONDITION_AVAILABLE } from '@odf/mco/constants';
import { getManagedClusterResourceObj } from '@odf/mco/hooks';
import { ACMManagedClusterKind } from '@odf/mco/types';
import { useModalWrapper } from '@odf/shared';
import { getName } from '@odf/shared/selectors';
import { useCustomTranslation } from '@odf/shared/useCustomTranslationHook';
import { useK8sWatchResource } from '@openshift-console/dynamic-plugin-sdk';
import {
  Button,
  ButtonVariant,
  Content,
  Flex,
  FlexItem,
  HelperText,
  HelperTextItem,
} from '@patternfly/react-core';
import { validateManagedClusterCondition } from '../../utils/disaster-recovery';
import {
  clearTestDryRunPending,
  getEndTestFailoverPatch,
  isTestDryRunClearPending,
} from '../../utils/test-failover';

export const ConvertTestFailoverModal = React.lazy(
  () => import('./convert-test-failover-modal')
);
export const CleanUpTestModal = React.lazy(
  () => import('./cleanup-test-modal')
);

// True only when ManagedClusterConditionAvailable is True.
// Unknown, False, and a missing cluster are not available.
const isClusterAvailable = (
  name: string | undefined,
  clusters: ACMManagedClusterKind[],
  ready: boolean
): boolean => {
  if (!ready || !name) {
    return false;
  }
  const cluster = clusters.find((item) => getName(item) === name);
  return (
    !!cluster &&
    validateManagedClusterCondition(
      cluster,
      MANAGED_CLUSTER_CONDITION_AVAILABLE
    )
  );
};

type TestFailoverHoldAlertProps = {
  drpcName?: string;
  drpcNamespace?: string;
  homeCluster?: string;
  peerCluster?: string;
  actionStartTime?: string;
  // Pre-test action from Ramen last-action; chooses clean-up restore shape.
  lastAction?: string;
  // False once Convert or Clean up is patched, until Ramen leaves the hold.
  dryRun?: boolean;
  currentFailoverCluster?: string;
  // Closes the DR status popover before an external modal opens.
  onConvert?: () => void;
  onCleanUp?: () => void;
};

export const TestFailoverHoldAlert: React.FC<TestFailoverHoldAlertProps> = ({
  drpcName,
  drpcNamespace,
  homeCluster,
  peerCluster = '',
  actionStartTime = '',
  lastAction,
  dryRun,
  currentFailoverCluster = '',
  onConvert: onConvertLaunched,
  onCleanUp: onCleanUpLaunched,
}) => {
  const { t } = useCustomTranslation();
  const launcher = useModalWrapper();
  const [managedClusters, managedClustersLoaded, managedClustersError] =
    useK8sWatchResource<ACMManagedClusterKind[]>(
      getManagedClusterResourceObj()
    );
  const canPatch = !!drpcName && !!drpcNamespace && !!dryRun;
  const hasSession = !!actionStartTime;
  const dryRunClearPending = isTestDryRunClearPending(
    drpcNamespace,
    drpcName,
    actionStartTime
  );

  React.useEffect(() => {
    if (!dryRun && dryRunClearPending) {
      clearTestDryRunPending(drpcNamespace, drpcName, actionStartTime);
    }
  }, [actionStartTime, dryRun, dryRunClearPending, drpcName, drpcNamespace]);

  // After Convert/Clean up clears dryRun, Ramen may still sit on the hold for a
  // few watches. The watched DRPC can still say dryRun until that update
  // arrives. Show a wait message instead of Convert / Clean up buttons.
  if (!dryRun || dryRunClearPending) {
    return (
      <FlexItem>
        <Content component="p">
          {t(
            'Your request is being processed. This may take a few moments. No further action is needed.'
          )}
        </Content>
      </FlexItem>
    );
  }

  const endPatches =
    canPatch && hasSession && homeCluster
      ? getEndTestFailoverPatch({
          homeCluster,
          actionStartTime,
          lastAction,
          peerCluster,
          currentFailoverCluster,
        })
      : null;

  // Disabled when home cluster is missing or restore patch is unsafe.
  // Site failure hides the button instead of disabling it.
  const canCleanUp = canPatch && hasSession && !!homeCluster && !!endPatches;
  const canConvert = canPatch && hasSession;
  const cleanUpDisabledReason =
    canPatch && hasSession && !homeCluster
      ? t(
          'The application deployment cluster could not be resolved from the placement decision or DRPlacementControl. Check the application placement and try again.'
        )
      : canPatch && hasSession && !!homeCluster && !endPatches
        ? t(
            'Clean up is unavailable because the pre-test placement cannot be restored. Check the DRPlacementControl last-action annotation and peer cluster.'
          )
        : undefined;

  const clusterList = Array.isArray(managedClusters) ? managedClusters : [];
  const clustersReady = managedClustersLoaded && !managedClustersError;
  // Prefer failoverCluster from the DRPC; fall back to the DR peer name.
  const testPeerCluster = currentFailoverCluster || peerCluster || '';
  const gateOnReachability = canPatch && hasSession;
  const primaryUp = isClusterAvailable(homeCluster, clusterList, clustersReady);
  const failoverUp = isClusterAvailable(
    testPeerCluster,
    clusterList,
    clustersReady
  );

  // Hide Clean up only when the named primary is confirmed down.
  // A missing home name keeps the existing disabled button and helper text.
  const showCleanUp =
    !gateOnReachability ||
    (clustersReady &&
      (!homeCluster || primaryUp) &&
      (canCleanUp || !!cleanUpDisabledReason));
  const showConvert =
    !gateOnReachability || (clustersReady && failoverUp && canConvert);

  const onConvert = () => {
    if (!canConvert || !showConvert) return;
    onConvertLaunched?.();
    launcher(ConvertTestFailoverModal, {
      isOpen: true,
      extraProps: { drpcName, drpcNamespace, actionStartTime },
    });
  };

  const onCleanUp = () => {
    if (!canCleanUp || !showCleanUp) return;
    onCleanUpLaunched?.();
    launcher(CleanUpTestModal, {
      isOpen: true,
      extraProps: {
        drpcName,
        drpcNamespace,
        actionStartTime,
        homeCluster,
        lastAction,
        peerCluster,
        currentFailoverCluster,
      },
    });
  };

  const convertLabel = t('Convert to real failover');
  const cleanUpLabel = t('Clean up test');

  return (
    <FlexItem>
      <Content component="p">
        {t(
          'Workloads are protected on both clusters. To complete the test failover session, proceed with {{cleanUp}}. If required, you can {{convert}} to make the failover permanent.',
          { cleanUp: cleanUpLabel, convert: convertLabel }
        )}
      </Content>
      {(showConvert || showCleanUp) && (
        <Flex
          className="pf-v6-u-mt-sm"
          flexWrap={{ default: 'nowrap' }}
          spaceItems={{ default: 'spaceItemsSm' }}
        >
          {showConvert && (
            <Button
              variant={ButtonVariant.warning}
              isDisabled={!canConvert}
              onClick={onConvert}
            >
              {convertLabel}
            </Button>
          )}
          {showCleanUp && (
            <Button
              variant={ButtonVariant.primary}
              isDisabled={!canCleanUp}
              onClick={onCleanUp}
            >
              {cleanUpLabel}
            </Button>
          )}
        </Flex>
      )}
      {showCleanUp && cleanUpDisabledReason && (
        <HelperText className="pf-v6-u-mt-sm">
          <HelperTextItem variant="warning">
            {cleanUpDisabledReason}
          </HelperTextItem>
        </HelperText>
      )}
    </FlexItem>
  );
};
