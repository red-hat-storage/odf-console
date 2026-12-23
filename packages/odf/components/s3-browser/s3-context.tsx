import * as React from 'react';
import { ODF_ADMIN } from '@odf/core/features';
import { S3ProviderType } from '@odf/core/types';
import { StatusBox } from '@odf/shared/generic/status-box';
import { dataPathSeparationProxy, S3Commands } from '@odf/shared/s3';
import { useCustomTranslation } from '@odf/shared/useCustomTranslationHook';
import { isClientPlugin } from '@odf/shared/utils';
import { useFlag } from '@openshift-console/dynamic-plugin-sdk';
import * as _ from 'lodash-es';
import { LazyLoginForm } from '../s3-common/components/LazyLogin';
import { useClient } from '../s3-common/hooks/useClient';
import { useProviderConfig } from '../s3-common/hooks/useProviderConfig';
import { useProviderType } from '../s3-common/hooks/useProviderType';
import { useSecretData } from '../s3-common/hooks/useSecretData';
import { useSecretRef } from '../s3-common/hooks/useSecretRef';
import { useStorage } from '../s3-common/hooks/useStorage';
import { StorageType, SecretRef } from '../s3-common/types';
import {
  getObjectStorageNotReadyAlert,
  isMcgAdminSecretNotFound,
} from '../s3-common/utils';

type S3ContextType = {
  s3Client: S3Commands;
  logout?: () => void;
  setSecretRef?: (
    value: SecretRef,
    targetStorageType: StorageType,
    hasOBCOwnerRef?: boolean
  ) => void;
};

type S3ProviderProps = {
  children: React.ReactNode;
  loading?: boolean;
  error?: unknown;
  s3Provider?: S3ProviderType;
};

export const S3Context = React.createContext<S3ContextType>(
  {} as S3ContextType
);

// ToDo: In case this provider is needed at too many places, consider applying it to the console's root or use redux instead
export const S3Provider: React.FC<S3ProviderProps> = ({
  children,
  loading,
  error,
  s3Provider,
}) => {
  const { t } = useCustomTranslation();
  const isAdmin = useFlag(ODF_ADMIN);
  const isClientCluster = isClientPlugin();

  const providerType = useProviderType(s3Provider);

  const {
    config: providerConfig,
    isLoading: providerConfigLoading,
    error: providerConfigError,
  } = useProviderConfig(providerType);

  const {
    secretRef: storedSecretRef,
    setSecretRef,
    logout,
  } = useStorage(providerType);

  const { secretRef, secretFieldKeys } = useSecretRef(
    storedSecretRef,
    providerConfig
  );

  const { secretData, secretLoaded, secretError } = useSecretData(secretRef);

  const {
    client,
    dataPathClient,
    error: s3ClientError,
  } = useClient(secretData, secretFieldKeys, providerConfig, providerType);

  let s3Client = client;
  if (isClientCluster && dataPathClient) {
    s3Client = dataPathSeparationProxy(
      client as S3Commands,
      dataPathClient as S3Commands
    );
  }

  const allLoaded =
    secretLoaded &&
    !providerConfigLoading &&
    !_.isEmpty(providerConfig) &&
    !_.isEmpty(s3Client) &&
    !loading;
  const anyError = secretError || providerConfigError || s3ClientError || error;

  const contextData = React.useMemo(
    () => ({
      s3Client: (s3Client as S3Commands) || ({} as S3Commands),
      logout: isAdmin ? undefined : logout,
      setSecretRef: isAdmin ? undefined : setSecretRef,
    }),
    [s3Client, isAdmin, logout, setSecretRef]
  );

  // Admin (Provider) flow: no login form (auto login using a pre-created admin secret)
  // Non-admin (Provider) & Client cluster flow: show login form if secret is not loaded
  const shouldShowLogin = isAdmin
    ? false
    : _.isEmpty(secretRef) && secretLoaded;
  if (shouldShowLogin) {
    return <LazyLoginForm onLogin={setSecretRef} logout={logout} />;
  }

  if (allLoaded && !anyError) {
    return (
      <S3Context.Provider value={contextData}>{children}</S3Context.Provider>
    );
  }

  if (
    isMcgAdminSecretNotFound({
      isAdmin,
      providerType,
      secretError,
      secretName: secretRef?.name,
      adminSecretName: providerConfig?.adminSecretName,
    })
  ) {
    return getObjectStorageNotReadyAlert(t, providerType);
  }

  return <StatusBox loaded={allLoaded} loadError={anyError} />;
};
