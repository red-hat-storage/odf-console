import * as React from 'react';
import { DRActionType } from '@odf/mco/constants';
import { ACMManagedClusterKind } from '@odf/mco/types';
import { useModalWrapper } from '@odf/shared';
import { useK8sWatchResource } from '@openshift-console/dynamic-plugin-sdk';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  clearTestDryRunPending,
  markTestDryRunCleared,
} from '../../utils/test-failover';
import {
  CleanUpTestModal,
  ConvertTestFailoverModal,
  TestFailoverHoldAlert,
} from './test-failover-actions';

jest.mock('@odf/shared', () => ({
  ...jest.requireActual('@odf/shared'),
  useModalWrapper: jest.fn(),
}));

jest.mock('@openshift-console/dynamic-plugin-sdk', () => ({
  ...jest.requireActual('@openshift-console/dynamic-plugin-sdk'),
  useK8sWatchResource: jest.fn(),
}));

const launcher = jest.fn();
const onConvert = jest.fn();
const onCleanUp = jest.fn();
const useK8sWatchResourceMock = useK8sWatchResource as jest.Mock;

const managedCluster = (
  name: string,
  available: boolean
): ACMManagedClusterKind =>
  ({
    metadata: { name },
    status: {
      conditions: [
        {
          type: 'ManagedClusterConditionAvailable',
          status: available ? 'True' : 'False',
        },
      ],
    },
  }) as ACMManagedClusterKind;

const bothUp = [managedCluster('east-1', true), managedCluster('west-1', true)];
const primaryDown = [
  managedCluster('east-1', false),
  managedCluster('west-1', true),
];
const failoverDown = [
  managedCluster('east-1', true),
  managedCluster('west-1', false),
];

const renderAlert = (
  opts: {
    homeCluster?: string;
    peerCluster?: string;
    currentFailoverCluster?: string;
    actionStartTime?: string;
    dryRun?: boolean;
    lastAction?: string;
    managedClusters?: ACMManagedClusterKind[];
    clustersLoaded?: boolean;
    clustersError?: Error;
  } = {}
) => {
  const {
    homeCluster = 'east-1',
    peerCluster = 'west-1',
    currentFailoverCluster = 'west-1',
    actionStartTime = '2024-01-01T10:00:00Z',
    dryRun = true,
    managedClusters = bothUp,
    clustersLoaded = true,
    clustersError,
  } = opts;
  const lastAction = 'lastAction' in opts ? opts.lastAction : '';

  useK8sWatchResourceMock.mockReturnValue([
    managedClusters,
    clustersLoaded,
    clustersError,
  ]);

  return render(
    <TestFailoverHoldAlert
      drpcName="app-drpc"
      drpcNamespace="app-ns"
      homeCluster={homeCluster}
      peerCluster={peerCluster}
      currentFailoverCluster={currentFailoverCluster}
      actionStartTime={actionStartTime}
      lastAction={lastAction}
      dryRun={dryRun}
      onConvert={onConvert}
      onCleanUp={onCleanUp}
    />
  );
};

describe('TestFailoverHoldAlert', () => {
  beforeEach(() => {
    launcher.mockReset();
    onConvert.mockReset();
    onCleanUp.mockReset();
    (useModalWrapper as jest.Mock).mockReturnValue(launcher);
    useK8sWatchResourceMock.mockReturnValue([bothUp, true, undefined]);
  });

  it('launches Convert and Clean up modals by identity', async () => {
    const user = userEvent.setup();
    renderAlert();

    expect(launcher).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole('button', { name: 'Convert to real failover' })
    );
    expect(launcher).toHaveBeenCalledWith(
      ConvertTestFailoverModal,
      expect.objectContaining({
        extraProps: expect.not.objectContaining({
          homeCluster: expect.anything(),
        }),
      })
    );

    launcher.mockReset();
    await user.click(screen.getByRole('button', { name: 'Clean up test' }));
    expect(launcher).toHaveBeenCalledWith(
      CleanUpTestModal,
      expect.objectContaining({
        extraProps: expect.objectContaining({
          homeCluster: 'east-1',
          lastAction: '',
        }),
      })
    );
  });

  it('disables Clean up with helper text when restore is unsafe or home is missing', () => {
    const { unmount } = renderAlert({
      homeCluster: 'west-1',
      peerCluster: '',
      currentFailoverCluster: 'east-1',
      lastAction: DRActionType.FAILOVER,
    });
    expect(
      screen.getByRole('button', { name: 'Clean up test' })
    ).toBeDisabled();
    expect(
      screen.getByText(
        /Clean up is unavailable because the pre-test placement cannot be restored/
      )
    ).toBeInTheDocument();
    unmount();

    renderAlert({
      homeCluster: '',
      peerCluster: 'west-1',
      currentFailoverCluster: 'west-1',
    });
    expect(
      screen.getByRole('button', { name: 'Clean up test' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Convert to real failover' })
    ).toBeEnabled();
    expect(
      screen.getByText(
        /The application deployment cluster could not be resolved/
      )
    ).toBeInTheDocument();
  });

  it('hides Clean up while the original primary is down and shows it after recovery', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAlert({ managedClusters: primaryDown });
    expect(
      screen.queryByRole('button', { name: 'Clean up test' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Convert to real failover' })
    ).toBeEnabled();
    expect(launcher).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole('button', { name: 'Convert to real failover' })
    );
    expect(launcher).toHaveBeenCalledWith(
      ConvertTestFailoverModal,
      expect.objectContaining({
        extraProps: expect.objectContaining({
          drpcName: 'app-drpc',
          drpcNamespace: 'app-ns',
        }),
      })
    );
    unmount();

    renderAlert({ managedClusters: bothUp });
    expect(screen.getByRole('button', { name: 'Clean up test' })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Convert to real failover' })
    ).toBeEnabled();
  });

  it('hides Convert while the failover cluster is down', () => {
    renderAlert({ managedClusters: failoverDown });
    expect(
      screen.queryByRole('button', { name: 'Convert to real failover' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clean up test' })).toBeEnabled();
  });

  it('hides both actions until cluster reachability is known', () => {
    const { unmount } = renderAlert({ clustersLoaded: false });
    expect(
      screen.queryByRole('button', { name: 'Clean up test' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Convert to real failover' })
    ).not.toBeInTheDocument();
    unmount();

    renderAlert({ clustersError: new Error('watch failed') });
    expect(
      screen.queryByRole('button', { name: 'Clean up test' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Convert to real failover' })
    ).not.toBeInTheDocument();
  });

  it('hides the hold buttons after confirm while the watch still has dryRun', () => {
    markTestDryRunCleared('app-ns', 'app-drpc', '2024-01-01T10:00:00Z');
    renderAlert({ dryRun: true });
    expect(
      screen.getByText(
        'Your request is being processed. This may take a few moments. No further action is needed.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Convert to real failover' })
    ).not.toBeInTheDocument();
    clearTestDryRunPending('app-ns', 'app-drpc', '2024-01-01T10:00:00Z');
  });

  it('shows a processing message instead of buttons after dryRun clears', () => {
    renderAlert({ dryRun: false, actionStartTime: '' });
    expect(
      screen.getByText(
        'Your request is being processed. This may take a few moments. No further action is needed.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Convert to real failover' })
    ).not.toBeInTheDocument();
  });
});
