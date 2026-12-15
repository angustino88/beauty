# LabMango 3D dashboard

Open **/dashboard/3d** after signing in. Room navigation, station placement and removal use the existing LabMango endpoints. The layout tools require the existing lab_operations.manage permission. Use the station panel to search by name, slot, model or status, and select a station to pin its readings.

## Choosing and sharing models

Select a station, open **Change model**, inspect the cabinet and choose **Apply**. The choice is stored in local storage on the current browser and origin. Users sharing a browser profile share the same preferences. **Restore automatic model** removes the override. With no override the viewer checks the reported model, then the station name, then uses the compute rack. The original GLB remains available as **Original rack**.

**Model library** also opens without a selected station. Choose **Export GLB** to save a standalone model. Each new cabinet combines a hardware mesh and a front panel with a 2,048 × 4,096 texture. The room view shares geometry and 512 × 1,024 textures per cabinet type. Only selecting the original rack requests the legacy asset. The 12 new models are illustrative. Dimensions, cables, lamps and screens do not establish actual equipment specifications or sensor state.

## Readings and scope

Room summaries use only the placed stations that have readings for each metric. Coverage counts indicate how many stations reported. Power is a sum over reporting stations. Missing values show a dash. An incomplete station can still raise a warning or critical alert from an available measurement. Thresholds are in src/features/interactive-dashboard/config/rackThresholds.ts. The dashboard reads snapshots and does not infer history. The current queries request the first 100 rooms and the first 100 station records in the selected room. Additional mapped stations retain their placement and name but may lack detail readings.

## Development

Run npm run dev and open **/dcim.html** for a sample room showing all 12 models. This development entry has no backend integration. It uses separate preferences and is excluded from the default production entry. The main application keeps its authenticated route.

Run the focused tests with the following command.

    node --experimental-strip-types --test src/features/interactive-dashboard/{models,utils}/*.test.ts

With the development server running and Playwright Chromium installed, run the following smoke test. Set DCIM_URL for a different development origin and CHROMIUM_PATH to use a system browser.

    node scripts/check-dcim.mjs
