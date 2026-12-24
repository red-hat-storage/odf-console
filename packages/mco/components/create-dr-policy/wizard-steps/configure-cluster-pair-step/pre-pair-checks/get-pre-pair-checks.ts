import { PrePairCheckId, ReplicationType } from '@odf/mco/constants';
import type { ManagedClusterInfoType } from '@odf/mco/types';
import {
  getReplicationTypeForPair,
  type StorageVendorDescriptor,
} from '@odf/mco/utils/storage-vendor-registry';
import { odfPrerequisitesCheck } from './odf-prerequisites';
import { storageClassCompatibilityCheck } from './storage-class-compatibility';
import { submarinerCheck } from './submariner';
import type { PrePairCheck } from './types';

const PRE_PAIR_CHECKS: Record<PrePairCheckId, PrePairCheck> = {
  [PrePairCheckId.OdfPrerequisites]: odfPrerequisitesCheck,
  [PrePairCheckId.StorageClassCompatibility]: storageClassCompatibilityCheck,
  submariner: submarinerCheck,
};

const NO_CHECKS: PrePairCheck[] = [];

/**
 * Metro-DR pairs share one Ceph cluster and replicate synchronously.
 * Submariner is a Regional-DR requirement, so it is not part of that pair's checks.
 */
const prePairCheckIdsForClusters = (
  descriptor: StorageVendorDescriptor,
  clusters: ManagedClusterInfoType[]
): PrePairCheckId[] =>
  getReplicationTypeForPair(descriptor, clusters) === ReplicationType.SYNC
    ? descriptor.prePairChecks.filter((id) => id !== PrePairCheckId.Submariner)
    : descriptor.prePairChecks;

export const getPrePairChecks = (
  descriptor: StorageVendorDescriptor | null | undefined,
  clusters: ManagedClusterInfoType[] = []
): PrePairCheck[] =>
  descriptor?.prePairChecks.length
    ? prePairCheckIdsForClusters(descriptor, clusters).map(
        (id) => PRE_PAIR_CHECKS[id]
      )
    : NO_CHECKS;
