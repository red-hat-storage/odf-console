import * as React from 'react';
import {
  IBM_SCALE_NAMESPACE,
  IBM_SCALE_OPERATOR_NAME,
} from '@odf/core/constants';
import { RemoteClusterKind } from '@odf/core/types/scale';
import {
  ClusterServiceVersionKind,
  ClusterServiceVersionModel,
  getName,
} from '@odf/shared';
import { RemoteClusterModel } from '@odf/shared/models/scale';
import { OverviewDetailItem as DetailItem } from '@odf/shared/overview-page';
import { useCustomTranslation } from '@odf/shared/useCustomTranslationHook';
import { ExternalLink, referenceForModel } from '@odf/shared/utils';
import { useK8sWatchResource } from '@openshift-console/dynamic-plugin-sdk';
import { useParams } from 'react-router';
import {
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  DescriptionList,
} from '@patternfly/react-core';

const DetailsCard: React.FC<{}> = () => {
  const { t } = useCustomTranslation();
  const { systemName } = useParams();
  const [remoteCluster, remoteClusterLoaded, remoteClusterError] =
    useK8sWatchResource<RemoteClusterKind>({
      kind: referenceForModel(RemoteClusterModel),
      isList: false,
      namespace: IBM_SCALE_NAMESPACE,
      name: systemName,
    });

  const [csvs] = useK8sWatchResource<ClusterServiceVersionKind[]>({
    kind: referenceForModel(ClusterServiceVersionModel),
    namespaced: true,
    isList: true,
    namespace: IBM_SCALE_NAMESPACE,
  });

  const ibmCSV = csvs?.find((csv) =>
    csv.metadata.name.includes(IBM_SCALE_OPERATOR_NAME)
  );
  const operatorVersion = ibmCSV?.spec?.version;

  const clusterName = getName(remoteCluster);
  const rawEndpoint = remoteCluster?.spec?.gui?.hosts?.[0];
  const endpointUrl =
    rawEndpoint && !/^https?:\/\//i.test(rawEndpoint)
      ? `https://${rawEndpoint}`
      : rawEndpoint;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Details')}</CardTitle>
      </CardHeader>
      <CardBody>
        <DescriptionList>
          <DetailItem
            key="cluster-name"
            title={t('Cluster name')}
            isLoading={!remoteClusterLoaded}
            error={remoteClusterError}
          >
            {clusterName || 'N/A'}
          </DetailItem>
          <DetailItem key="version" title={t('Version')}>
            {operatorVersion || 'N/A'}
          </DetailItem>
          <DetailItem key="created-on" title={t('Created on')}>
            {remoteCluster?.metadata?.creationTimestamp}
          </DetailItem>
          <DetailItem key="url" title={t('Remote cluster endpoint URL')}>
            <ExternalLink href={endpointUrl} text={endpointUrl} />
          </DetailItem>
        </DescriptionList>
      </CardBody>
    </Card>
  );
};

export default DetailsCard;
