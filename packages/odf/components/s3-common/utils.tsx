import * as React from 'react';
import { S3ProviderType } from '@odf/core/types';
import { NooBaaObjectBucketClaimModel } from '@odf/shared/models';
import { SecretKind } from '@odf/shared/types';
import { isClientPlugin, isNotFoundError } from '@odf/shared/utils';
import { ListPageBody } from '@openshift-console/dynamic-plugin-sdk';
import { LaunchModal } from '@openshift-console/dynamic-plugin-sdk/lib/app/modal-support/ModalProvider';
import { TFunction } from 'i18next';
import { Alert, AlertVariant, Label, Spinner } from '@patternfly/react-core';
import { InfoCircleIcon } from '@patternfly/react-icons';
import { IAction } from '@patternfly/react-table';
import { LazyLoginModal } from './components/LazyLogin';
import { SetSecretRefWithStorage, ClientType } from './types';

type McgAdminSecretNotFoundParams = {
  isAdmin: boolean;
  providerType: S3ProviderType;
  secretError: unknown;
  secretName?: string;
  adminSecretName?: string;
};

export const isMcgAdminSecretNotFound = ({
  isAdmin,
  providerType,
  secretError,
  secretName,
  adminSecretName,
}: McgAdminSecretNotFoundParams): boolean =>
  isAdmin &&
  !isClientPlugin() &&
  (providerType === S3ProviderType.Noobaa ||
    providerType === S3ProviderType.RgwInt) &&
  !!adminSecretName &&
  secretName === adminSecretName &&
  isNotFoundError(secretError);

export const getObjectStorageNotReadyAlert = (
  t: TFunction,
  providerType: S3ProviderType
) => (
  <ListPageBody>
    <Alert
      variant={AlertVariant.custom}
      isInline
      customIcon={<Spinner size="md" />}
      title={t('Object Storage is not ready')}
    >
      {providerType === S3ProviderType.RgwInt
        ? t(
            'The required RGW resources have not been created yet. Bucket information will become available after the RADOS Object Gateway deployment completes and the S3 endpoint is configured. Expected readiness time is 5-10 minutes after StorageCluster creation.'
          )
        : t(
            'The required MCG resources have not been created yet. Bucket information will become available after NooBaa deployment completes and the S3 endpoint is configured. Expected readiness time is 5-10 minutes after StorageCluster creation.'
          )}
    </Alert>
  </ListPageBody>
);

export const hasOBCOwnerRef = (secret: SecretKind | null): boolean => {
  if (!secret?.metadata?.ownerReferences) {
    return false;
  }

  const obcApiVersion = `${NooBaaObjectBucketClaimModel.apiGroup}/${NooBaaObjectBucketClaimModel.apiVersion}`;

  return secret.metadata.ownerReferences.some(
    (ref) =>
      ref.kind === NooBaaObjectBucketClaimModel.kind &&
      ref.apiVersion === obcApiVersion
  );
};

export const getAccountActionsItems = (
  t: TFunction,
  launcher: LaunchModal,
  providerType: S3ProviderType,
  logout: () => void,
  setSecretRef: SetSecretRefWithStorage,
  clientType?: ClientType
): IAction[] => [
  {
    title: t('Sign in to another account'),
    description: t('You will be signed out of this account.'),
    onClick: () =>
      launcher(LazyLoginModal, {
        isOpen: true,
        extraProps: {
          providerType,
          logout,
          onLogin: setSecretRef,
          type: clientType,
        },
      }),
  },
  {
    title: t('Sign out'),
    onClick: () => logout(),
  },
];

export const getAcountBadge = (t: TFunction) => (
  <Label color="green" icon={<InfoCircleIcon />}>
    {t('Signed in with credentials')}
  </Label>
);
