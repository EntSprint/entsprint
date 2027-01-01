// Local preparation. Production cutover awaits a zero-cost server and verified migration.
// Never restore unauthenticated aggregate account synchronization.
window.ENTSPRINT_CONFIG = {
    cloudEnabled: false,
    secureBackendEnabled: false,
    arenaEnabled: false,
    firebase: null,
    region: 'europe-west1',
    appCheckSiteKey: '',
    emulator: false
};
