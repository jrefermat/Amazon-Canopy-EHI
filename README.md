# Amazon Canopy Health Tracker

A Google Earth Engine app that maps 2020–2024 NDVI trends and scores canopy health at any clicked point in an Amazon study area. **[Live app](https://natural-night-506114-p9.projects.earthengine.app/view/amazon-ehi-tracker)**

## Visual Preview
<!-- Add assets/preview.gif, then uncomment: ![App Preview](assets/preview.gif) -->

<img width="2880" alt="App interface with a point selected" src="https://github.com/user-attachments/assets/a274f6fd-4ae1-440b-bee0-c8e9bdee5853" />

## Problem & Objective
A single image shows how green a forest is, not where it is heading. This app combines recent canopy greenness with the multi-year trend to flag possible degradation or recovery.

## Data Source & Preprocessing
| Item | Value in code |
| :--- | :--- |
| Collection | `COPERNICUS/S2_SR_HARMONIZED` (Sentinel-2 surface reflectance) |
| Date range | `2020-01-01` to `2024-12-31` (end date is exclusive) |
| Scene filter | `CLOUDY_PIXEL_PERCENTAGE < 20` |
| Cloud mask | `QA60` bits 10 (cloud) and 11 (cirrus) |
| Point statistics / chart resolution | 30 m (`tileScale: 4` for statistics) |
| Study area | 10 km buffer around lon -62.2159, lat -3.1019 |
| Forest mask | Mean NDVI > 0.5, applied to the trend map layer |

## Methodology & Math
**Indices**

$$NDVI = \frac{B8 - B4}{B8 + B4} \qquad EVI = 2.5 \cdot \frac{NIR - RED}{NIR + 6 \cdot RED - 7.5 \cdot BLUE + 1}$$

EVI uses reflectance divided by 10000 and is offered in the time-series chart only.

**Trend:** per-pixel ordinary least squares over all observations, with `t` in years since 2000:

$$NDVI(t) = \beta_0 + \beta_1 t + \varepsilon$$

**Ecosystem Health Index (EHI)**, where `recent` is the mean 2024 NDVI:

$$EHI = 0.5 \cdot clamp\left(\frac{NDVI_{recent}}{0.85}, 0, 1\right) + 0.5 \cdot clamp(0.5 + 10\beta_1, 0, 1)$$

| EHI | Label |
| :--- | :--- |
| ≥ 0.70 | Thriving Ecosystem |
| 0.45 to < 0.70 | Moderate / Vulnerable |
| < 0.45 | Severe Degradation |

The map layer shows the NDVI slope (red to green, -0.05 to 0.05 per year). EHI is computed only for clicked points.

## Limitations & Caveats
- **Cloud masking gap:** Earth Engine lists `QA60` as masked out from 2022-01-25 to 2024-02-28. Because the code builds its mask from that band, observations in this window are likely dropped, affecting both the trend and the 2024 mean. Confirm by checking a point chart for a gap.
- The linear fit has no seasonal term and no significance test.
- EHI weights, the 0.85 NDVI ceiling, the slope multiplier and the class thresholds are chosen heuristics, not field-validated.
- NDVI can saturate over dense canopy.
- A falling trend does not by itself show deforestation.
- Covers one small study area, not the Amazon Basin.

## Reproducibility & Stack
1. Open the [Earth Engine Code Editor](https://code.earthengine.google.com/) (requires an Earth Engine account).
2. Paste in [`src/app.js`](src/app.js) and click **Run**.

Stack: JavaScript, Google Earth Engine API (`ui` widgets and charts).

## License
[MIT](LICENSE)
