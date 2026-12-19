import {registry} from 'chart.js';
import {isFinite} from 'chart.js/helpers';

function scaleValue(scale, value, fallback) {
  value = typeof value === 'number' ? value : scale.parse(value);
  return isFinite(value) ?
    {value: scale.getPixelForValue(value), transitionable: true} :
    {value: fallback};
}

function updateBoxAxis(streaming, axis, axisId, min, max) {
  const end = axis + '2';
  const reverse = min.value > max.value;

  if (min.transitionable) {
    streaming[reverse ? end : axis] = {axisId};
  }
  if (max.transitionable) {
    streaming[reverse ? axis : end] = {axisId};
  }
  if (min.transitionable !== max.transitionable) {
    streaming[axis === 'x' ? 'width' : 'height'] = {axisId, reverse: min.transitionable};
  }
}

function updateBoxAnnotation(element, chart, options) {
  const {scales, chartArea} = chart;
  const {xScaleID, yScaleID, xMin, xMax, yMin, yMax} = options;
  const xScale = scales[xScaleID];
  const yScale = scales[yScaleID];
  const {top, left, bottom, right} = chartArea;
  const streaming = element.$streaming = {};

  if (xScale) {
    updateBoxAxis(streaming, 'x', xScaleID, scaleValue(xScale, xMin, left), scaleValue(xScale, xMax, right));
  }
  if (yScale) {
    updateBoxAxis(streaming, 'y', yScaleID, scaleValue(yScale, yMin, top), scaleValue(yScale, yMax, bottom));
  }
}

function updateLineAxis(streaming, clip, axis, axisId, min, max) {
  if (min.transitionable) {
    streaming[axis] = {axisId};
  } else {
    clip[axis === 'x' ? 'left' : 'top'] = min.value;
  }
  if (max.transitionable) {
    streaming[axis + '2'] = {axisId};
  } else {
    clip[axis === 'x' ? 'right' : 'bottom'] = max.value;
  }
}

function updateLineAnnotation(element, chart, options) {
  const {scales, chartArea} = chart;
  const {scaleID, value} = options;
  const scale = scales[scaleID];
  const {top, left, bottom, right} = chartArea;
  const streaming = element.$streaming = {};

  if (scale) {
    const isHorizontal = scale.isHorizontal();
    const pixel = scaleValue(scale, value);

    if (pixel.transitionable) {
      streaming[isHorizontal ? 'x' : 'y'] = {axisId: scaleID};
      streaming[isHorizontal ? 'x2' : 'y2'] = {axisId: scaleID};
    }
    return isHorizontal ? {top, bottom} : {left, right};
  }

  const {xScaleID, yScaleID, xMin, xMax, yMin, yMax} = options;
  const xScale = scales[xScaleID];
  const yScale = scales[yScaleID];
  const clip = {};

  if (xScale) {
    updateLineAxis(streaming, clip, 'x', xScaleID, scaleValue(xScale, xMin, left), scaleValue(xScale, xMax, right));
  }
  if (yScale) {
    updateLineAxis(streaming, clip, 'y', yScaleID, scaleValue(yScale, yMin, top), scaleValue(yScale, yMax, bottom));
  }

  return clip;
}

function updatePointAnnotation(element, chart, options) {
  const scales = chart.scales;
  const {xScaleID, yScaleID, xValue, yValue} = options;
  const xScale = scales[xScaleID];
  const yScale = scales[yScaleID];
  const streaming = element.$streaming = {};

  if (xScale) {
    const x = scaleValue(xScale, xValue);

    if (x.transitionable) {
      streaming.x = {axisId: xScaleID};
    }
  }

  if (yScale) {
    const y = scaleValue(yScale, yValue);

    if (y.transitionable) {
      streaming.y = {axisId: yScaleID};
    }
  }
}

function initAnnotationPlugin() {
  const BoxAnnotation = registry.getElement('boxAnnotation');
  const LineAnnotation = registry.getElement('lineAnnotation');
  const PointAnnotation = registry.getElement('pointAnnotation');
  const resolveBoxAnnotationProperties = BoxAnnotation.prototype.resolveElementProperties;
  const resolveLineAnnotationProperties = LineAnnotation.prototype.resolveElementProperties;
  const resolvePointAnnotationProperties = PointAnnotation.prototype.resolveElementProperties;

  BoxAnnotation.prototype.resolveElementProperties = function(chart, options) {
    updateBoxAnnotation(this, chart, options);
    return resolveBoxAnnotationProperties.call(this, chart, options);
  };

  LineAnnotation.prototype.resolveElementProperties = function(chart, options) {
    const chartArea = chart.chartArea;
    chart.chartArea = updateLineAnnotation(this, chart, options);
    const properties = resolveLineAnnotationProperties.call(this, chart, options);
    chart.chartArea = chartArea;
    return properties;
  };

  PointAnnotation.prototype.resolveElementProperties = function(chart, options) {
    updatePointAnnotation(this, chart, options);
    return resolvePointAnnotationProperties.call(this, chart, options);
  };
}

export function attachChart(plugin, chart) {
  const streaming = chart.$streaming;

  if (streaming.annotationPlugin !== plugin) {
    const afterUpdate = plugin.afterUpdate;

    initAnnotationPlugin();
    streaming.annotationPlugin = plugin;
    plugin.afterUpdate = (_chart, args, options) => {
      const mode = args.mode;
      const animationOpts = options.animation;

      if (mode === 'quiet') {
        options.animation = false;
      }
      afterUpdate.call(this, _chart, args, options);
      if (mode === 'quiet') {
        options.animation = animationOpts;
      }
    };
  }
}

export function getElements(chart) {
  const plugin = chart.$streaming.annotationPlugin;

  if (plugin) {
    const state = plugin._getState(chart);
    return state && state.elements || [];
  }
  return [];
}

export function detachChart(chart) {
  delete chart.$streaming.annotationPlugin;
}

