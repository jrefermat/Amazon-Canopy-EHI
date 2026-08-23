# Amazon Rainforest Canopy Ecosystem Health Index

An interactive [Google Earth Engine (GEE) web application](https://natural-night-506114-p9.projects.earthengine.app/view/amazon-ehi-tracker) designed to monitor forest dynamics, quantify canopy health, and track deforestation across the Amazon Basin using Sentinel 2 satellite imagery.

![EE App Preview](https://img.shields.io/badge/Google_Earth_Engine-API-green?style=for-the-badge&logo=google)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

---

## Key Features

* **Interactive Point Inspection:** Click anywhere on the highlighted region to show data from 2020 to 2024.
* **Spectral Index Toggle:** UI dropdown allowing users to toggle between **NDVI** (Normalized Difference Vegetation Index) and **EVI** (Enhanced Vegetation Index).
* **Trend Mapping (OLS Regression):** Spatial visualization of annual slope ($\beta_1$). Highlights canopy degradation (Red) versus recovery/greening (Green) over the period.
* **Ecosystem Health Index (EHI):** A custom 0.00 to 1.00 metric calculated per pixel to quantify canopy health. The highlighted region is based on these scores, on a gradient from Orange (0.00) to Green (1.00).
* **Cloud & Artifact Masking:** Created Sentinel 2 `QA60` cloud/cirrus filter paired with baseline forest masking to eliminate water and atmospheric noise for cleaner image.

---

## Math

### 1. Ordinary Least Squares (OLS) Linear Regression

To model vegetation trends across time, an Ordinary Least Squares (OLS) linear model is fitted independently to each pixel's NDVI time series:

$$\text{NDVI}(t) = \beta_0 + \beta_1 \cdot t + \varepsilon$$

Where:
* $\text{NDVI}(t)$ is the observed vegetation index at time $t$.
* $t$ is time measured in fractional years (e.g., years relative to baseline).
* $\beta_0$ is the intercept parameter (baseline greenness).
* $\beta_1$ is the slope coefficient representing the **annual rate of NDVI change**.
  * $\beta_1 > 0$: Indicates multi-year vegetation growth or forest recovery.
  * $\beta_1 < 0$: Indicates multi-year canopy degradation or deforestation.
* $\varepsilon$ is the residual error term.

---

### 2. Ecosystem Health Index (EHI)

To evaluate forest vitality beyond temporary weather fluctuations, the platform calculates a composite **Ecosystem Health Index (EHI)**:

$$\text{EHI} = 0.5 \cdot \text{clamp}\left(\frac{\text{NDVI}_{\text{recent}}}{0.85}, 0, 1\right) + 0.5 \cdot \text{clamp}\left(0.5 + 10 \cdot \beta_1, 0, 1\right)$$

#### Health Status Categories

| Score Range | Status Badge | Description |
| :--- | :--- | :--- |
| **0.70 – 1.00** | **Thriving Ecosystem** | High canopy density with stable or positive growth trajectory. |
| **0.45 – 0.69** | **Moderate / Vulnerable** | Reduced canopy cover or mild degradation trends. |
| **0.00 – 0.44** | **Severe Degradation** | Canopy loss, severe disturbances, or deforestation. |

---

## Tech Stack & Architecture

* **Platform:** Google Earth Engine Code Editor (JavaScript API)
* **Data Source:** `COPERNICUS/S2_SR_HARMONIZED` (Sentinel 2 Surface Reflectance)
* **Statistical Methods:** Ordinary Least Squares (OLS) Linear Regression, Temporal Median Compositing
* **Optimization:** Custom `tileScale` memory chunking and dynamic spatial scaling ($30\text{m}$) for live `reduceRegion` evaluations.

---

## Live Demo & Usage

* **Live Web App:** [GEE App](https://natural-night-506114-p9.projects.earthengine.app/view/amazon-ehi-tracker)

### Running Source Code Locally

If you prefer to inspect or modify the source code directly:

1. Open [Google Earth Engine Code Editor](https://code.earthengine.google.com/).
2. Copy the contents of `app.js` from this repository.
3. Paste code into your script editor and hit **Run**.

---

## Here is what the interface should look like once a point inside the region is selected:

<img width="2880" height="1620" alt="image" src="https://github.com/user-attachments/assets/a274f6fd-4ae1-440b-bee0-c8e9bdee5853" />
