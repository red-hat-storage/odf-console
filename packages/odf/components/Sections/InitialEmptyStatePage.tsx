import * as React from 'react';
import { ExternalSystemsSelectModal } from '@odf/core/modals/ConfigureDF/ExternalSystemsModal';
import { StorageClusterCreateModal } from '@odf/core/modals/ConfigureDF/StorageClusterCreateModal';
import { getModalStartPoint } from '@odf/core/modals/ConfigureDF/util';
import { FDF_FLAG } from '@odf/core/redux';
import { StartingPoint } from '@odf/core/types/install-ui';
import {
  externalSystemsDoc,
  PageHeading,
  useCustomTranslation,
  planDeploymentDoc,
} from '@odf/shared';
import { useModalWrapper } from '@odf/shared';
import { DOC_VERSION } from '@odf/shared/hooks/use-doc-version';
import { ViewDocumentation } from '@odf/shared/utils';
import { useFlag } from '@openshift-console/dynamic-plugin-sdk';
import { TFunction } from 'i18next';
import { Helmet } from 'react-helmet';
import { Trans } from 'react-i18next';
import { useLocation } from 'react-router';
import {
  Button,
  ButtonVariant,
  EmptyState,
  EmptyStateActions,
  EmptyStateBody,
  EmptyStateFooter,
} from '@patternfly/react-core';
import { CubesIcon, StorageDomainIcon } from '@patternfly/react-icons';

const getPageTitle = (path: string, t: TFunction) => {
  if (path.includes(StartingPoint.STORAGE_CLUSTER)) {
    return t('Storage cluster');
  }
  if (path.includes(StartingPoint.OBJECT_STORAGE)) {
    return t('Object storage');
  }
  if (path.includes(StartingPoint.EXTERNAL_SYSTEMS)) {
    return t('External systems');
  }
  if (path.includes(StartingPoint.OVERVIEW)) {
    return t('Overview');
  }
  return t('Storage cluster');
};

const EmptyStateBodyObjectPage: React.FC = () => {
  const { t } = useCustomTranslation();
  return (
    <Trans t={t}>
      To access Object Storage, you can either configure the storage
      cluster(provider block, file and object) or deploy MCG only(for Object
      storage without block and file)
    </Trans>
  );
};

const EmptyStateBodyStorageClusterPage: React.FC = () => {
  const { t } = useCustomTranslation();
  return (
    <Trans t={t}>
      Provision a storage cluster using local devices on your OpenShift nodes.
      Data Foundation with block, shared filesystem and object services
    </Trans>
  );
};

const EmptyStateBodyOverviewPage: React.FC = () => {
  const { t } = useCustomTranslation();
  return (
    <Trans t={t}>
      Start configuring your storage platform to unlock core Data Foundation
      features.
    </Trans>
  );
};

const EmptyStateBodyExternalSystemPage: React.FC = () => {
  const { t } = useCustomTranslation();
  const isFDF = useFlag(FDF_FLAG);
  const cephBrand = isFDF
    ? t('IBM Ceph Storage')
    : t('Red Hat/IBM Ceph Storage');

  return (
    <Trans t={t} values={{ cephBrand }}>
      Connect an external storage cluster to get started. Add{' '}
      <span className="pf-v6-u-font-weight-bold">
        {'IBM FlashSystem, IBM Storage Scale or {{cephBrand}}'}
      </span>{' '}
      to begin managing it.
    </Trans>
  );
};

const EmptyStatePageBody: React.FC = () => {
  const location = useLocation();
  const startingPoint = getModalStartPoint(location.pathname);
  switch (startingPoint) {
    case StartingPoint.OVERVIEW:
      return <EmptyStateBodyOverviewPage />;
    case StartingPoint.STORAGE_CLUSTER:
      return <EmptyStateBodyStorageClusterPage />;
    case StartingPoint.OBJECT_STORAGE:
      return <EmptyStateBodyObjectPage />;
    case StartingPoint.EXTERNAL_SYSTEMS:
      return <EmptyStateBodyExternalSystemPage />;
    default:
      return <EmptyStateBodyOverviewPage />;
  }
};

const ExternalSystemsEmptyState: React.FC = () => {
  const { t } = useCustomTranslation();
  const launchModal = useModalWrapper();
  return (
    <EmptyState
      headingLevel="h4"
      icon={CubesIcon}
      titleText={t('No external systems connected')}
    >
      <EmptyStateBody>
        <EmptyStatePageBody />
      </EmptyStateBody>
      <EmptyStateFooter>
        <EmptyStateActions>
          <Button
            data-test="configure-external-systems"
            variant={ButtonVariant.primary}
            onClick={() => {
              launchModal(ExternalSystemsSelectModal, {});
            }}
          >
            {t('Connect external systems')}
          </Button>
        </EmptyStateActions>
        <EmptyStateActions>
          <ViewDocumentation
            doclink={externalSystemsDoc(DOC_VERSION)}
            text={t('Explore all supported external systems')}
          />
        </EmptyStateActions>
      </EmptyStateFooter>
    </EmptyState>
  );
};
const InitialEmptyStatePage: React.FC = () => {
  const { t } = useCustomTranslation();
  const location = useLocation();
  const path = location.pathname;
  const title = getPageTitle(path, t);
  const launchModal = useModalWrapper();
  const isExternalSystems = path.includes(StartingPoint.EXTERNAL_SYSTEMS);

  return (
    <>
      <Helmet>
        <title>{title}</title>
      </Helmet>
      <PageHeading title={title} />
      {!!isExternalSystems ? (
        <ExternalSystemsEmptyState />
      ) : (
        <EmptyState
          headingLevel="h4"
          icon={StorageDomainIcon}
          titleText={t('Storage cluster is not configured')}
        >
          <EmptyStateBody>
            <EmptyStatePageBody />
          </EmptyStateBody>
          <EmptyStateFooter>
            <EmptyStateActions>
              <Button
                data-test="configure-data-foundation"
                variant={ButtonVariant.primary}
                onClick={() => {
                  launchModal(StorageClusterCreateModal, {});
                }}
              >
                {t('Configure Data Foundation')}
              </Button>
            </EmptyStateActions>
            <EmptyStateActions>
              <Button
                variant={ButtonVariant.link}
                component={'a'}
                href={planDeploymentDoc(DOC_VERSION)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('Documentation link')}
              </Button>
            </EmptyStateActions>
          </EmptyStateFooter>
        </EmptyState>
      )}
    </>
  );
};

export default InitialEmptyStatePage;
