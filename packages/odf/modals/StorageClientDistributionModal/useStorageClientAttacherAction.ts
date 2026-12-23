import { useMemo } from 'react';
import {
  getDriver,
  getProvisioner,
  StorageClassModel,
  StorageClassResourceKind,
  useModalWrapper,
  VolumeSnapshotClassKind,
  VolumeSnapshotClassModel,
} from '@odf/shared';
import {
  isCephDriver,
  isCephWithNFSOrNooBaaProvisioner,
  isEncryptedStorageClass,
} from '@odf/shared/utils';
import { Action, K8sModel } from '@openshift-console/dynamic-plugin-sdk';
import { LaunchModal } from '@openshift-console/dynamic-plugin-sdk/lib/app/modal-support/ModalProvider';
import { StorageClientAttacherModal } from './StorageClientAttacherModal';

const isStorageClass = (
  resource: StorageClassResourceKind | VolumeSnapshotClassKind
): resource is StorageClassResourceKind =>
  resource.kind === StorageClassModel.kind;

const isVolumeSnapshotClass = (
  resource: StorageClassResourceKind | VolumeSnapshotClassKind
): resource is VolumeSnapshotClassKind =>
  resource.kind === VolumeSnapshotClassModel.kind;

export const useStorageClientAttacherAction = (
  resource: StorageClassResourceKind | VolumeSnapshotClassKind
) => {
  const launchModal = useModalWrapper();
  const actions = useMemo(() => {
    const items = [];
    if (
      isStorageClass(resource) &&
      isCephWithNFSOrNooBaaProvisioner(getProvisioner(resource))
    ) {
      const isEncrypted = isEncryptedStorageClass(resource);
      items.push(
        AttachResourceToStorageClientModal(
          resource,
          StorageClassModel,
          launchModal,
          isEncrypted
        )
      );
    }
    if (isVolumeSnapshotClass(resource) && isCephDriver(getDriver(resource))) {
      items.push(
        AttachResourceToStorageClientModal(
          resource,
          VolumeSnapshotClassModel,
          launchModal
        )
      );
    }
    return [items, true, undefined];
  }, [resource, launchModal]);
  return actions;
};

const AttachResourceToStorageClientModal = (
  resource: StorageClassResourceKind | VolumeSnapshotClassKind,
  resourceModel: K8sModel,
  launchModal: LaunchModal,
  disabled = false
): Action => {
  return {
    id: 'attach-resources',
    label: 'Distribute to storage clients',
    insertBefore: 'edit-labels',
    disabled,
    cta: () => {
      if (disabled) {
        return;
      }
      launchModal(StorageClientAttacherModal, {
        extraProps: { resource, resourceModel },
        isOpen: true,
        closeModal: null,
      });
    },
  };
};
