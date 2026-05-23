// usb-export.js — JS bridge for our native UsbExportPlugin
import { registerPlugin } from '@capacitor/core';

export const UsbExport = registerPlugin('UsbExport', {
    web: {
        // Web fallback: not used in production (native-only)
        pickFolder: async () => { throw new Error('USB export only available on native device'); },
        writeFile: async () => { throw new Error('USB export only available on native device'); },
        writeBase64File: async () => { throw new Error('USB export only available on native device'); },
    }
});
