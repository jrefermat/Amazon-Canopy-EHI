// map settings & region
var roi = ee.Geometry.Point([-62.2159, -3.1019]).buffer(10000); // amazon 
var startDate = ee.Date('2020-01-01'); // 5yr window
var endDate = ee.Date('2024-12-31');

Map.setOptions('SATELLITE');
Map.centerObject(roi, 12);

// data and spectral preparation
// Per-pixel mask from the Scene Classification Layer (SCL), available for all study years.
// Removed: 1 saturated, 3 cloud shadow, 8 and 9 cloud, 10 cirrus, 11 snow/ice.
var maskS2clouds = function(image) {
  var scl = image.select('SCL');
  var mask = scl.neq(1)
      .and(scl.neq(3))
      .and(scl.neq(8))
      .and(scl.neq(9))
      .and(scl.neq(10))
      .and(scl.neq(11));
  return image.updateMask(mask);
};

var addIndicesAndTime = function(img) {
  var ndvi = img.normalizedDifference(['B8', 'B4']).rename('NDVI');
  
  var nir = img.select('B8').divide(10000);
  var red = img.select('B4').divide(10000);
  var blue = img.select('B2').divide(10000);
  var evi = img.expression(
    '2.5 * ((NIR - RED) / (NIR + 6 * RED - 7.5 * BLUE + 1))',
    {'NIR': nir, 'RED': red, 'BLUE': blue}
  ).rename('EVI');
  
  var years = img.date().difference(ee.Date('2000-01-01'), 'year');
  var timeBand = ee.Image(years).rename('t');
  var constant = ee.Image(1).rename('constant');
  
  return img.addBands([ndvi, evi, timeBand.toFloat(), constant.toFloat()]);
};

var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(roi)
  .filterDate(startDate, endDate)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
  .map(maskS2clouds)
  .map(addIndicesAndTime);

// memory optimized trend & health index calc
// OLS regression
var regression = s2.select(['constant', 't', 'NDVI'])
  .reduce(ee.Reducer.linearRegression({numX: 2, numY: 1}));

var slope = regression.select('coefficients')
  .arrayProject([0])
  .arrayFlatten([['constant', 'slope']])
  .select('slope')
  .clip(roi);

//  average recent NDVI state
var recentNDVI = s2.filterDate('2024-01-01', endDate).select('NDVI').mean().clip(roi);

var meanNDVI = s2.select('NDVI').mean();
var forestMask = meanNDVI.gt(0.5);
var maskedSlope = slope.updateMask(forestMask);

//trend layer
Map.addLayer(maskedSlope, {
  min: -0.05, max: 0.05,
  palette: ['#d7191c', '#fdae61', '#ffffbf', '#a6d96a', '#1a9641']
}, 'Long-Term NDVI Trend (Slope)');

// ui panel & interactive click
var lastClickedPoint = null;

var inspectorPanel = ui.Panel({
  style: {width: '360px', position: 'bottom-right', padding: '10px'}
});
var scorePanel = ui.Panel();
var chartPanel = ui.Panel();

// ui panel titles
inspectorPanel.add(ui.Label({
  value: 'Amazon Canopy Health Tracker',
  style: {fontWeight: 'bold', fontSize: '16px', margin: '0px 0px 8px 0px'}
}));

var indexDropdown = ui.Select({
  items: [
    {label: 'NDVI (Vegetation Index)', value: 'NDVI'},
    {label: 'EVI (Enhanced Vegetation Index)', value: 'EVI'}
  ],
  value: 'NDVI',
  onChange: function(selectedBand) {
    if (lastClickedPoint) {
      renderChartAndMetric(lastClickedPoint, selectedBand);
    }
  }
});

inspectorPanel.add(ui.Label('Select Canopy Point for Graph:'));
inspectorPanel.add(indexDropdown);
inspectorPanel.add(ui.Label('Click anywhere to inspect health score & graph.'));
inspectorPanel.add(scorePanel);
inspectorPanel.add(chartPanel);
Map.add(inspectorPanel);

Map.style().set('cursor', 'crosshair');

function renderChartAndMetric(point, bandName) {
  chartPanel.clear();
  scorePanel.clear();
  scorePanel.add(ui.Label('Calculating Ecosystem Health Index...'));
  chartPanel.add(ui.Label('Loading time series chart...'));
  
  var metricImage = recentNDVI.rename('recent').addBands(slope.rename('slope'));
  
  // added tileScale: 4 and scale: 30
  metricImage.reduceRegion({
    reducer: ee.Reducer.mean(),
    geometry: point,
    scale: 30,
    tileScale: 4
  }).evaluate(function(stats) {
    scorePanel.clear();
    
    if (!stats || stats.recent === null || stats.slope === null) {
      scorePanel.add(ui.Label('Score Unavailable (No valid data at point)'));
      return;
    }
    
    var curNDVI = stats.recent;
    var curSlope = stats.slope;
    
    var densityScore = Math.min(1, Math.max(0, curNDVI / 0.85));
    var trajectoryScore = Math.min(1, Math.max(0, 0.5 + (curSlope * 10)));
    var healthScore = (0.5 * densityScore + 0.5 * trajectoryScore);
    
    var status = 'Thriving Ecosystem';
    var badgeColor = '#2e7d32';
    
    if (healthScore < 0.45) {
      status = 'Severe Degradation';
      badgeColor = '#c62828';
    } else if (healthScore < 0.70) {
      status = 'Moderate / Vulnerable';
      badgeColor = '#f57f17';
    }
    
    var scoreLabel = ui.Label({
      value: 'EHI Score: ' + healthScore.toFixed(2) + ' / 1.00 (' + status + ')',
      style: {
        fontWeight: 'bold',
        fontSize: '12px',
        color: '#ffffff',
        backgroundColor: badgeColor,
        padding: '6px 8px',
        margin: '4px 0px 8px 0px',
        borderRadius: '4px'
      }
    });
    
    scorePanel.add(scoreLabel);
  });
  
  // time series chart for point
  var pointCollection = s2.filterBounds(point).select([bandName]);
  var chartColor = (bandName === 'NDVI') ? '#2e7d32' : '#00796b';
  
  var clickChart = ui.Chart.image.series({
    imageCollection: pointCollection,
    region: point,
    reducer: ee.Reducer.mean(),
    scale: 30
  }).setOptions({
    title: bandName + ' History: (' + point.coordinates().get(0).getInfo().toFixed(2) + ', ' + point.coordinates().get(1).getInfo().toFixed(2) + ')',
    hAxis: {title: 'Date'},
    vAxis: {title: bandName, viewWindow: {min: 0, max: 1}},
    lineWidth: 1,
    pointSize: 2,
    colors: [chartColor],
    trendlines: { 0: {color: 'red', lineWidth: 1.5, opacity: 0.8} }
  }).setChartType('ScatterChart');
  
  chartPanel.clear();
  chartPanel.add(clickChart);
}

Map.onClick(function(coords) {
  lastClickedPoint = ee.Geometry.Point([coords.lon, coords.lat]);
  
  var locationLayer = ui.Map.Layer(lastClickedPoint, {color: 'cyan'}, 'Clicked Location');
  Map.layers().set(1, locationLayer);
  
  renderChartAndMetric(lastClickedPoint, indexDropdown.getValue());
});
