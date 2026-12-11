import { PrePairCheckId, StorageVendorId } from '@odf/mco/constants';
import { ManagedClusterInfoType } from '@odf/mco/types';
import { getDescriptorById } from '@odf/mco/utils/storage-vendor-registry';
import { getPrePairChecks } from './get-pre-pair-checks';

const METRO_FSID = '11111111-2222-3333-4444-555555555501';

const cluster = (
  name: string,
  cephFSID: string,
  client = false
): ManagedClusterInfoType => ({
  metadata: { name },
  id: name,
  isManagedClusterAvailable: true,
  odfInfo: {
    storageClusterInfo: {
      storageClusterNamespacedName: 'ocs-storagecluster/openshift-storage',
      cephFSID,
      deploymentType: client ? 'external' : 'internal',
      ...(client ? { clientInfo: { name, clusterId: name } } : {}),
    },
    odfVersion: '4.20.0',
    isValidODFVersion: true,
    storageClusterCount: 1,
  },
});

const checkIds = (clusters: ManagedClusterInfoType[]) =>
  getPrePairChecks(
    getDescriptorById(StorageVendorId.DataFoundation),
    clusters
  ).map((check) => check.id);

describe('getPrePairChecks', () => {
  it('omits Submariner for a Metro-DR client pair that shares one Ceph cluster', () => {
    expect(
      checkIds([
        cluster('metro-client-1', METRO_FSID, true),
        cluster('metro-client-2', METRO_FSID, true),
      ])
    ).not.toContain(PrePairCheckId.Submariner);
  });

  it('omits Submariner for a Metro-DR pair that is not a provider client', () => {
    expect(
      checkIds([cluster('metro-a', METRO_FSID), cluster('metro-b', METRO_FSID)])
    ).not.toContain(PrePairCheckId.Submariner);
  });

  it('keeps Submariner for a Regional-DR client pair', () => {
    expect(
      checkIds([
        cluster(
          'regional-client-1',
          '22222222-2222-3333-4444-555555555502',
          true
        ),
        cluster(
          'regional-client-2',
          '33333333-2222-3333-4444-555555555503',
          true
        ),
      ])
    ).toContain(PrePairCheckId.Submariner);
  });

  it('keeps Submariner when the Ceph cluster id is missing', () => {
    expect(checkIds([cluster('east-1', ''), cluster('west-1', '')])).toContain(
      PrePairCheckId.Submariner
    );
  });

  it('still runs the other Data Foundation checks for a Metro-DR pair', () => {
    expect(
      checkIds([
        cluster('metro-client-1', METRO_FSID, true),
        cluster('metro-client-2', METRO_FSID, true),
      ])
    ).toEqual([
      PrePairCheckId.OdfPrerequisites,
      PrePairCheckId.StorageClassCompatibility,
    ]);
  });
});
