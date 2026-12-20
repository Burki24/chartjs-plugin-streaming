/*!
 * @qultoltd/chartjs-plugin-streaming v3.10.0
 * https://github.com/qultoltd/chartjs-plugin-streaming
 * (c) 2017-2023 Akihiko Kusanagi
 * Released under the MIT license
 */
(function (global, factory) {
typeof exports === 'object' && typeof module !== 'undefined' ? module.exports = factory(require('chart.js'), require('chart.js/helpers')) :
typeof define === 'function' && define.amd ? define(['chart.js', 'chart.js/helpers'], factory) :
(global = typeof globalThis !== 'undefined' ? globalThis : global || self, global.ChartStreaming = factory(global.Chart, global.Chart.helpers));
})(this, (function (chart_js, helpers) { 'use strict';

function clamp(value, lower, upper) {
  return Math.min(Math.max(value, lower), upper);
}

function resolveOption(scale, key) {
  const realtimeOpts = scale.options.realtime;
  const streamingOpts = scale.chart.options.plugins.streaming;
  return helpers.valueOrDefault(realtimeOpts[key], streamingOpts[key]);
}

function getAxisMap(element, {x, y}, {xAxisID, yAxisID}) {
  const axisMap = {};

  helpers.each(x, key => {
    axisMap[key] = {axisId: xAxisID};
  });
  helpers.each(y, key => {
    axisMap[key] = {axisId: yAxisID};
  });
  return axisMap;
}

/**
* Cancel animation polyfill
*/
const cancelAnimFrame = (function() {
  if (typeof window === 'undefined') {
    return helpers.noop;
  }
  return window.cancelAnimationFrame;
}());

function startFrameRefreshTimer(context, func) {
  if (!context.frameRequestID) {
    const refresh = () => {
      const frameRequestID = context.frameRequestID;
      const nextRefresh = context.nextRefresh || 0;
      const now = Date.now();

      if (nextRefresh <= now) {
        const newFrameRate = helpers.callback(func);
        // The callback may stop this loop or replace it with another one.
        if (context.frameRequestID !== frameRequestID) {
          return;
        }
        const frameDuration = 1000 / (Math.max(newFrameRate, 0) || 30);
        const newNextRefresh = context.nextRefresh + frameDuration || 0;

        context.nextRefresh = newNextRefresh > now ? newNextRefresh : now + frameDuration;
      }
      context.frameRequestID = helpers.requestAnimFrame.call(window, refresh);
    };
    context.frameRequestID = helpers.requestAnimFrame.call(window, refresh);
  }
}

function stopFrameRefreshTimer(context) {
  const frameRequestID = context.frameRequestID;

  if (frameRequestID) {
    cancelAnimFrame.call(window, frameRequestID);
    delete context.frameRequestID;
  }
}

function stopDataRefreshTimer(context) {
  const refreshTimerID = context.refreshTimerID;

  if (refreshTimerID) {
    clearInterval(refreshTimerID);
    delete context.refreshTimerID;
    delete context.refreshInterval;
  }
}

function startDataRefreshTimer(context, func, interval) {
  if (!context.refreshTimerID) {
    const refreshTimerID = context.refreshTimerID = setInterval(() => {
      const newInterval = helpers.callback(func);

      // Do not restart a stopped timer or overwrite a replacement callback.
      if (context.refreshTimerID !== refreshTimerID) {
        return;
      }
      if (context.refreshInterval !== newInterval && !isNaN(newInterval)) {
        stopDataRefreshTimer(context);
        startDataRefreshTimer(context, func, newInterval);
      }
    }, interval || 0);
    context.refreshInterval = interval || 0;
  }
}

function scaleValue(scale, value, fallback) {
  value = typeof value === 'number' ? value : scale.parse(value);
  return helpers.isFinite(value) ?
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
  const BoxAnnotation = chart_js.registry.getElement('boxAnnotation');
  const LineAnnotation = chart_js.registry.getElement('lineAnnotation');
  const PointAnnotation = chart_js.registry.getElement('pointAnnotation');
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

function attachChart$1(plugin, chart) {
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

function getElements(chart) {
  const plugin = chart.$streaming.annotationPlugin;

  if (plugin) {
    const state = plugin._getState(chart);
    return state && state.elements || [];
  }
  return [];
}

function detachChart$1(chart) {
  delete chart.$streaming.annotationPlugin;
}

const transitionKeys$1 = {x: ['x', 'caretX'], y: ['y', 'caretY']};

function update$1(...args) {
  const me = this;
  const element = me.getActiveElements()[0];

  if (element) {
    // 2023.01.04
    // const meta = me._chart.getDatasetMeta(element.datasetIndex);
    const meta = me.chart.getDatasetMeta(element.datasetIndex);

    me.$streaming = getAxisMap(me, transitionKeys$1, meta);
  } else {
    me.$streaming = {};
  }

  me.constructor.prototype.update.call(me, ...args);
}

const chartStates = new WeakMap();

function getState(chart) {
  let state = chartStates.get(chart);

  if (!state) {
    state = {originalScaleOptions: {}};
    chartStates.set(chart, state);
  }
  return state;
}

function removeState(chart) {
  chartStates.delete(chart);
}

function storeOriginalScaleOptions(chart) {
  const {originalScaleOptions} = getState(chart);
  const scales = chart.scales;

  helpers.each(scales, scale => {
    const id = scale.id;

    if (!originalScaleOptions[id]) {
      originalScaleOptions[id] = {
        duration: resolveOption(scale, 'duration'),
        delay: resolveOption(scale, 'delay')
      };
    }
  });
  helpers.each(originalScaleOptions, (opt, key) => {
    if (!scales[key]) {
      delete originalScaleOptions[key];
    }
  });
  return originalScaleOptions;
}

function zoomRealTimeScale(scale, zoom, center, limits) {
  const {chart, axis} = scale;
  const {minDuration = 0, maxDuration = Infinity, minDelay = -Infinity, maxDelay = Infinity} = limits && limits[axis] || {};
  const realtimeOpts = scale.options.realtime;
  const duration = resolveOption(scale, 'duration');
  const delay = resolveOption(scale, 'delay');
  const newDuration = clamp(duration * (2 - zoom), minDuration, maxDuration);
  let maxPercent, newDelay;

  storeOriginalScaleOptions(chart);

  if (scale.isHorizontal()) {
    maxPercent = (scale.right - center.x) / (scale.right - scale.left);
  } else {
    maxPercent = (scale.bottom - center.y) / (scale.bottom - scale.top);
  }
  newDelay = delay + maxPercent * (duration - newDuration);
  realtimeOpts.duration = newDuration;
  realtimeOpts.delay = clamp(newDelay, minDelay, maxDelay);
  return newDuration !== scale.max - scale.min;
}

function panRealTimeScale(scale, delta, limits) {
  const {chart, axis} = scale;
  const {minDelay = -Infinity, maxDelay = Infinity} = limits && limits[axis] || {};
  const delay = resolveOption(scale, 'delay');
  const newDelay = delay + (scale.getValueForPixel(delta) - scale.getValueForPixel(0));

  storeOriginalScaleOptions(chart);

  scale.options.realtime.delay = clamp(newDelay, minDelay, maxDelay);
  return true;
}

function resetRealTimeScaleOptions(chart) {
  const originalScaleOptions = storeOriginalScaleOptions(chart);

  helpers.each(chart.scales, scale => {
    const realtimeOptions = scale.options.realtime;

    if (realtimeOptions) {
      const original = originalScaleOptions[scale.id];

      if (original) {
        realtimeOptions.duration = original.duration;
        realtimeOptions.delay = original.delay;
      } else {
        delete realtimeOptions.duration;
        delete realtimeOptions.delay;
      }
    }
  });
}

function initZoomPlugin(plugin) {
  plugin.zoomFunctions.realtime = zoomRealTimeScale;
  plugin.panFunctions.realtime = panRealTimeScale;
}

function attachChart(plugin, chart) {
  const streaming = chart.$streaming;

  if (streaming.zoomPlugin !== plugin) {
    const resetZoom = streaming.resetZoom = chart.resetZoom;

    initZoomPlugin(plugin);
    chart.resetZoom = transition => {
      resetRealTimeScaleOptions(chart);
      resetZoom(transition);
    };
    streaming.zoomPlugin = plugin;
  }
}

function detachChart(chart) {
  const streaming = chart.$streaming;

  if (streaming.zoomPlugin) {
    chart.resetZoom = streaming.resetZoom;
    removeState(chart);
    delete streaming.resetZoom;
    delete streaming.zoomPlugin;
  }
}

// Ported from Chart.js 2.8.0 35273ee.
const INTERVALS = {
  millisecond: {
    common: true,
    size: 1,
    steps: [1, 2, 5, 10, 20, 50, 100, 250, 500]
  },
  second: {
    common: true,
    size: 1000,
    steps: [1, 2, 5, 10, 15, 30]
  },
  minute: {
    common: true,
    size: 60000,
    steps: [1, 2, 5, 10, 15, 30]
  },
  hour: {
    common: true,
    size: 3600000,
    steps: [1, 2, 3, 6, 12]
  },
  day: {
    common: true,
    size: 86400000,
    steps: [1, 2, 5]
  },
  week: {
    common: false,
    size: 604800000,
    steps: [1, 2, 3, 4]
  },
  month: {
    common: true,
    size: 2.628e9,
    steps: [1, 2, 3]
  },
  quarter: {
    common: false,
    size: 7.884e9,
    steps: [1, 2, 3, 4]
  },
  year: {
    common: true,
    size: 3.154e10
  }
};

// Ported from Chart.js 2.8.0 35273ee.
const UNITS = Object.keys(INTERVALS);

// Ported from Chart.js 2.8.0 35273ee.
function determineStepSize(min, max, unit, capacity) {
  const range = max - min;
  const {size: milliseconds, steps} = INTERVALS[unit];
  let factor;

  if (!steps) {
    return Math.ceil(range / (capacity * milliseconds));
  }

  for (let i = 0, ilen = steps.length; i < ilen; ++i) {
    factor = steps[i];
    if (Math.ceil(range / (milliseconds * factor)) <= capacity) {
      break;
    }
  }

  return factor;
}

// Ported from Chart.js 2.8.0 35273ee.
function determineUnitForAutoTicks(minUnit, min, max, capacity) {
  const range = max - min;
  const ilen = UNITS.length;

  for (let i = UNITS.indexOf(minUnit); i < ilen - 1; ++i) {
    const {common, size, steps} = INTERVALS[UNITS[i]];
    const factor = steps ? steps[steps.length - 1] : Number.MAX_SAFE_INTEGER;

    if (common && Math.ceil(range / (factor * size)) <= capacity) {
      return UNITS[i];
    }
  }

  return UNITS[ilen - 1];
}

// Ported from Chart.js 2.8.0 35273ee.
function determineMajorUnit(unit) {
  for (let i = UNITS.indexOf(unit) + 1, ilen = UNITS.length; i < ilen; ++i) {
    if (INTERVALS[UNITS[i]].common) {
      return UNITS[i];
    }
  }
}

// Ported from Chart.js 3.2.0 e1404ac.
function addTick(ticks, time, timestamps) {
  if (!timestamps) {
    ticks[time] = true;
  } else if (timestamps.length) {
    const {lo, hi} = helpers._lookup(timestamps, time);
    const timestamp = timestamps[lo] >= time ? timestamps[lo] : timestamps[hi];
    ticks[timestamp] = true;
  }
}

function resolveTickInterval(timeOpts, min, max, capacity) {
  const minor = timeOpts.unit || determineUnitForAutoTicks(timeOpts.minUnit, min, max, capacity);
  const major = determineMajorUnit(minor);
  const stepSize = timeOpts.stepSize || determineStepSize(min, max, minor, capacity);
  const weekday = minor === 'week' ? timeOpts.isoWeekday : false;
  const isoWeekday = helpers.isNumber(weekday) || weekday === true ? weekday : undefined;
  return {minor, major, stepSize, isoWeekday};
}

function firstTick(adapter, min, minor, isoWeekday) {
  if (isoWeekday !== undefined) {
    const start = +adapter.startOf(min, 'isoWeek', isoWeekday);
    return +adapter.startOf(start, 'day');
  }
  return +adapter.startOf(min, minor);
}

function alignToMajorUnit(adapter, first, minor, major, stepSize) {
  // Advance by whole minor steps from the start of the preceding major unit.
  const start = +adapter.startOf(first, major);
  const steps = ~~((first - start) / (INTERVALS[minor].size * stepSize));
  return +adapter.add(start, steps * stepSize, minor);
}

const datasetPropertyKeys = [
  'pointBackgroundColor',
  'pointBorderColor',
  'pointBorderWidth',
  'pointRadius',
  'pointRotation',
  'pointStyle',
  'pointHitRadius',
  'pointHoverBackgroundColor',
  'pointHoverBorderColor',
  'pointHoverBorderWidth',
  'pointHoverRadius',
  'backgroundColor',
  'borderColor',
  'borderSkipped',
  'borderWidth',
  'hoverBackgroundColor',
  'hoverBorderColor',
  'hoverBorderWidth',
  'hoverRadius',
  'hitRadius',
  'radius',
  'rotation'
];

function cleanActiveElements(active, datasetIndex, start, count) {
  let changed = false;

  if (count) {
    helpers.each(active, (item, index) => {
      if (item.datasetIndex === datasetIndex && item.index >= start) {
        if (item.index >= start + count) {
          // Chart and tooltip selections can share items; do not mutate them twice.
          active[index] = {...item, index: item.index - count};
        } else {
          active.splice(index, 1);
        }
        changed = true;
      }
    }, null, true);
  }
  return changed;
}

function cleanSelections(chart, datasetIndex, start, count) {
  const active = chart.getActiveElements();
  const changed = cleanActiveElements(active, datasetIndex, start, count);
  const tooltip = chart.tooltip;

  if (tooltip) {
    const tooltipActive = tooltip.getActiveElements();
    const tooltipChanged = tooltipActive === active ? changed : cleanActiveElements(tooltipActive, datasetIndex, start, count);

    if (tooltipChanged) {
      // Refresh only after Chart.js has synchronized parsed data and elements.
      tooltip.$streamingDataChanged = true;
    }
  }
}

function pausedRemovalStart(controller, axis, length, max) {
  // Preserve visible points and the two points following the pause boundary.
  for (let i = 0; i < length; ++i) {
    const point = controller.getParsed(i);
    if (point && !(point[axis] < max)) {
      return i + 2;
    }
  }
  return length + 2;
}

function expiredCount(controller, axis, length, start, min, ttl) {
  let end = start;
  for (; end < length; ++end) {
    const point = controller.getParsed(end);
    if (!point || !(point[axis] <= min)) {
      break;
    }
  }
  // Without an explicit TTL, retain two points for the existing Bézier curve.
  const count = end - start;
  return isNaN(ttl) ? Math.max(count - 2, 0) : count;
}

function trimDatasetProperties(dataset, start, count) {
  helpers.each(datasetPropertyKeys, key => {
    if (helpers.isArray(dataset[key])) {
      dataset[key].splice(start, count);
    }
  });
  helpers.each(dataset.datalabels, value => {
    if (helpers.isArray(value)) {
      value.splice(start, count);
    }
  });
}

function clean(scale) {
  const {chart, id, max} = scale;
  const duration = resolveOption(scale, 'duration');
  const delay = resolveOption(scale, 'delay');
  const ttl = resolveOption(scale, 'ttl');
  const pause = resolveOption(scale, 'pause');
  const min = Date.now() - (isNaN(ttl) ? duration + delay : ttl);
  let removalRange;

  helpers.each(chart.data.datasets, (dataset, datasetIndex) => {
    const meta = chart.getDatasetMeta(datasetIndex);
    const axis = id === meta.xAxisID && 'x' || id === meta.yAxisID && 'y';
    if (!axis) {
      return;
    }

    const {controller} = meta;
    const {data} = dataset;
    const length = data.length;
    const start = pause ? pausedRemovalStart(controller, axis, length, max) : 0;
    const count = expiredCount(controller, axis, length, start, min, ttl);

    data.splice(start, count);
    trimDatasetProperties(dataset, start, count);
    if (typeof data[0] !== 'object') {
      removalRange = {start, count};
    }
    cleanSelections(chart, datasetIndex, start, count);
  });
  if (removalRange) {
    chart.data.labels.splice(removalRange.start, removalRange.count);
  }
}

function transition(element, id, translate) {
  const animations = element.$animations || {};

  helpers.each(element.$streaming, (item, key) => {
    if (item.axisId === id) {
      const delta = item.reverse ? -translate : translate;
      const animation = animations[key];

      if (helpers.isFinite(element[key])) {
        element[key] -= delta;
      }
      if (animation) {
        animation._from -= delta;
        animation._to -= delta;
      }
    }
  });
}

function scroll(scale) {
  const {chart, id, $realtime: realtime} = scale;
  const duration = resolveOption(scale, 'duration');
  const delay = resolveOption(scale, 'delay');
  const isHorizontal = scale.isHorizontal();
  const length = isHorizontal ? scale.width : scale.height;
  const now = Date.now();
  const tooltip = chart.tooltip;
  const annotations = getElements(chart);
  let offset = length * (now - realtime.head) / duration;

  if (isHorizontal === !!scale.options.reverse) {
    offset = -offset;
  }

  // Shift all the elements leftward or downward
  helpers.each(chart.data.datasets, (dataset, datasetIndex) => {
    const meta = chart.getDatasetMeta(datasetIndex);
    const {data: elements = [], dataset: element} = meta;

    for (let i = 0, ilen = elements.length; i < ilen; ++i) {
      transition(elements[i], id, offset);
    }
    if (element) {
      transition(element, id, offset);
      delete element._path;
    }
  });

  // Shift all the annotation elements leftward or downward
  for (let i = 0, ilen = annotations.length; i < ilen; ++i) {
    transition(annotations[i], id, offset);
  }

  // Shift tooltip leftward or downward
  if (tooltip) {
    transition(tooltip, id, offset);
  }

  scale.max = now - delay;
  scale.min = scale.max - duration;

  realtime.head = now;
}

class RealTimeScale extends chart_js.TimeScale {

  constructor(props) {
    super(props);
    this.$realtime = this.$realtime || {};
  }

  init(scaleOpts, opts) {
    const me = this;

    super.init(scaleOpts, opts);
    startDataRefreshTimer(me.$realtime, () => {
      const chart = me.chart;
      const refreshTimerID = me.$realtime.refreshTimerID;
      const onRefresh = resolveOption(me, 'onRefresh');

      helpers.callback(onRefresh, [chart], me);
      // onRefresh may destroy the chart, invalidating the scale and its timer.
      if (me.$realtime.refreshTimerID !== refreshTimerID) {
        return;
      }
      clean(me);
      chart.update('quiet');
      return resolveOption(me, 'refresh');
    });
  }

  update(maxWidth, maxHeight, margins) {
    const me = this;
    const {$realtime: realtime, options} = me;
    const {bounds, offset, ticks: ticksOpts} = options;
    const {autoSkip, source, major: majorTicksOpts} = ticksOpts;
    const majorEnabled = majorTicksOpts.enabled;

    if (resolveOption(me, 'pause')) {
      stopFrameRefreshTimer(realtime);
    } else {
      if (!realtime.frameRequestID) {
        realtime.head = Date.now();
      }
      startFrameRefreshTimer(realtime, () => {
        const chart = me.chart;
        const streaming = chart.$streaming;

        scroll(me);
        if (streaming) {
          helpers.callback(streaming.render, [chart]);
        }
        return resolveOption(me, 'frameRate');
      });
    }

    options.bounds = undefined;
    options.offset = false;
    ticksOpts.autoSkip = false;
    ticksOpts.source = source === 'auto' ? '' : source;
    majorTicksOpts.enabled = true;

    super.update(maxWidth, maxHeight, margins);

    options.bounds = bounds;
    options.offset = offset;
    ticksOpts.autoSkip = autoSkip;
    ticksOpts.source = source;
    majorTicksOpts.enabled = majorEnabled;
  }

  buildTicks() {
    const me = this;
    const duration = resolveOption(me, 'duration');
    const delay = resolveOption(me, 'delay');
    const max = me.$realtime.head - delay;
    const min = max - duration;
    const maxArray = [1e15, max];
    const minArray = [-1e15, min];

    Object.defineProperty(me, 'min', {
      get: () => minArray.shift(),
      set: helpers.noop
    });
    Object.defineProperty(me, 'max', {
      get: () => maxArray.shift(),
      set: helpers.noop
    });

    const ticks = super.buildTicks();

    delete me.min;
    delete me.max;
    me.min = min;
    me.max = max;

    return ticks;
  }

  calculateLabelRotation() {
    const ticksOpts = this.options.ticks;
    const maxRotation = ticksOpts.maxRotation;

    ticksOpts.maxRotation = ticksOpts.minRotation || 0;
    super.calculateLabelRotation();
    ticksOpts.maxRotation = maxRotation;
  }

  fit() {
    const me = this;
    const options = me.options;

    super.fit();

    if (options.ticks.display && options.display && me.isHorizontal()) {
      me.paddingLeft = 3;
      me.paddingRight = 3;
      me._handleMargins();
    }
  }

  draw(chartArea) {
    const me = this;
    const {chart, ctx} = me;
    const area = me.isHorizontal() ?
      {
        left: chartArea.left,
        top: 0,
        right: chartArea.right,
        bottom: chart.height
      } : {
        left: 0,
        top: chartArea.top,
        right: chart.width,
        bottom: chartArea.bottom
      };

    me._gridLineItems = null;
    me._labelItems = null;

    // Clip and draw the scale
    helpers.clipArea(ctx, area);
    super.draw(chartArea);
    helpers.unclipArea(ctx);
  }

  destroy() {
    const realtime = this.$realtime;

    stopFrameRefreshTimer(realtime);
    stopDataRefreshTimer(realtime);
  }

  _generate() {
    const me = this;
    const adapter = me._adapter;
    const duration = resolveOption(me, 'duration');
    const delay = resolveOption(me, 'delay');
    const refresh = resolveOption(me, 'refresh');
    const max = me.$realtime.head - delay;
    const min = max - duration;
    const capacity = me._getLabelCapacity(min);
    const {time: timeOpts, ticks: ticksOpts} = me.options;
    const {minor, major, stepSize, isoWeekday} = resolveTickInterval(timeOpts, min, max, capacity);
    const majorTicksEnabled = ticksOpts.major.enabled;
    const ticks = {};
    let time = firstTick(adapter, min, minor, isoWeekday);
    let count;

    // Prevent browser from freezing in case user options request millions of milliseconds
    if (adapter.diff(max, min, minor) > 100000 * stepSize) {
      throw new Error(min + ' and ' + max + ' are too far apart with stepSize of ' + stepSize + ' ' + minor);
    }

    if (majorTicksEnabled && major && isoWeekday === undefined && !timeOpts.round) {
      time = alignToMajorUnit(adapter, time, minor, major, stepSize);
    }

    const timestamps = ticksOpts.source === 'data' && me.getDataTimestamps();
    for (count = 0; time < max + refresh; time = +adapter.add(time, stepSize, minor), count++) {
      addTick(ticks, time, timestamps);
    }

    if (time === max + refresh || count === 1) {
      addTick(ticks, time, timestamps);
    }

    return Object.keys(ticks).sort((a, b) => a - b).map(x => +x);
  }
}

RealTimeScale.id = 'realtime';

RealTimeScale.defaults = {
  bounds: 'data',
  adapters: {},
  time: {
    parser: false, // false == a pattern string from or a custom callback that converts its argument to a timestamp
    unit: false, // false == automatic or override with week, month, year, etc.
    round: false, // none, or override with week, month, year, etc.
    isoWeekday: false, // override week start day - see http://momentjs.com/docs/#/get-set/iso-weekday/
    minUnit: 'millisecond',
    displayFormats: {}
  },
  realtime: {},
  ticks: {
    autoSkip: false,
    source: 'auto',
    major: {
      enabled: true
    }
  }
};

chart_js.defaults.describe('scale.realtime', {
  _scriptable: name => name !== 'onRefresh'
});

var version = "3.10.0";

chart_js.defaults.set('transitions', {
  quiet: {
    animation: {
      duration: 0
    }
  }
});

const transitionKeys = {x: ['x', 'cp1x', 'cp2x'], y: ['y', 'cp1y', 'cp2y']};
const updateOverrides = new WeakMap();

function overrideMethod(chart, controller, key, value) {
  const overrides = updateOverrides.get(chart);
  let methods = overrides.get(controller);

  if (!methods) {
    methods = new Map();
    overrides.set(controller, methods);
  }
  if (!methods.has(key)) {
    methods.set(key, Object.getOwnPropertyDescriptor(controller, key));
  }
  controller[key] = value;
}

function restoreMethod(controller, methods, key) {
  if (methods.has(key)) {
    const descriptor = methods.get(key);

    if (descriptor) {
      Object.defineProperty(controller, key, descriptor);
    } else {
      delete controller[key];
    }
    methods.delete(key);
  }
}

function destroyRemovedScales(chart, previousScales) {
  helpers.each(previousScales, (scale, id) => {
    if (scale instanceof RealTimeScale && chart.scales[id] !== scale) {
      scale.destroy();
    }
  });
}

function update(mode) {
  const me = this;
  const previous = updateOverrides.get(me);
  const overrides = new Map();
  // Chart.js replaces/removes scales without invoking their destroy methods.
  const previousScales = {...me.scales};

  // Keep each update's overrides isolated, including nested updates from hooks.
  updateOverrides.set(me, overrides);
  try {
    if (mode === 'quiet') {
      helpers.each(me.data.datasets, (dataset, datasetIndex) => {
        const controller = me.getDatasetMeta(datasetIndex).controller;

        // Set transition mode to 'quiet'
        overrideMethod(me, controller, '_setStyle', function(element, index, _mode, active) {
          chart_js.DatasetController.prototype._setStyle.call(this, element, index, 'quiet', active);
        });
      });
    }

    chart_js.Chart.prototype.update.call(me, mode);
  } finally {
    // Dataset hooks may throw or cancel before afterDatasetUpdate can run.
    overrides.forEach((methods, controller) => {
      methods.forEach((descriptor, key) => restoreMethod(controller, methods, key));
    });
    if (previous) {
      updateOverrides.set(me, previous);
    } else {
      updateOverrides.delete(me);
    }
    destroyRemovedScales(me, previousScales);
  }
}

function render(chart) {
  const streaming = chart.$streaming;

  chart.render();

  // Rendering hooks may destroy the chart. Keep at most one pending hover replay.
  if (chart.canvas && streaming.lastMouseEvent && streaming.mouseEventTimerID === undefined) {
    streaming.mouseEventTimerID = setTimeout(() => {
      delete streaming.mouseEventTimerID;
      const lastMouseEvent = streaming.lastMouseEvent;
      if (chart.canvas && lastMouseEvent) {
        chart._eventHandler(lastMouseEvent);
      }
    }, 0);
  }
}

var StreamingPlugin = {
  id: 'streaming',

  version,

  beforeInit(chart) {
    const streaming = chart.$streaming = chart.$streaming || {render};
    const canvas = streaming.canvas = chart.canvas;
    const mouseEventListener = streaming.mouseEventListener = event => {
      const pos = helpers.getRelativePosition(event, chart);
      streaming.lastMouseEvent = {
        type: 'mousemove',
        chart: chart,
        native: event,
        x: pos.x,
        y: pos.y
      };
    };

    canvas.addEventListener('mousedown', mouseEventListener);
    canvas.addEventListener('mouseup', mouseEventListener);
  },

  afterInit(chart) {
    chart.update = update;
  },

  beforeUpdate(chart) {
    const {scales, elements} = chart.options;
    const tooltip = chart.tooltip;

    helpers.each(scales, ({type}) => {
      if (type === 'realtime') {
        // Allow Bézier control to be outside the chart
        elements.line.capBezierPoints = false;
      }
    });

    if (tooltip) {
      tooltip.update = update$1;
    }

    try {
      const plugin = chart_js.registry.getPlugin('annotation');
      attachChart$1(plugin, chart);
    } catch (e) {
      detachChart$1(chart);
    }

    try {
      const plugin = chart_js.registry.getPlugin('zoom');
      attachChart(plugin, chart);
    } catch (e) {
      detachChart(chart);
    }
  },

  afterUpdate(chart) {
    const tooltip = chart.tooltip;

    if (tooltip && tooltip.$streamingDataChanged) {
      delete tooltip.$streamingDataChanged;
      tooltip.update(true);
    }
  },

  beforeDatasetUpdate(chart, args) {
    const {meta, mode} = args;

    if (mode === 'quiet') {
      const {controller, $animations} = meta;

      // Skip updating element options if show/hide transition is active
      if ($animations && $animations.visible && $animations.visible._active) {
        overrideMethod(chart, controller, 'updateElement', helpers.noop);
        overrideMethod(chart, controller, 'updateSharedOptions', helpers.noop);
      }
    }
  },

  afterDatasetUpdate(chart, args) {
    const {meta, mode} = args;
    const {data: elements = [], dataset: element, controller} = meta;

    for (let i = 0, ilen = elements.length; i < ilen; ++i) {
      elements[i].$streaming = getAxisMap(elements[i], transitionKeys, meta);
    }
    if (element) {
      element.$streaming = getAxisMap(element, transitionKeys, meta);
    }

    if (mode === 'quiet') {
      const methods = updateOverrides.get(chart).get(controller);

      if (methods) {
        restoreMethod(controller, methods, 'updateElement');
        restoreMethod(controller, methods, 'updateSharedOptions');
      }
    }
  },

  beforeDatasetDraw(chart, args) {
    const {ctx, chartArea, width, height} = chart;
    const {xAxisID, yAxisID, controller} = args.meta;
    const area = {
      left: 0,
      top: 0,
      right: width,
      bottom: height
    };

    if (xAxisID && controller.getScaleForId(xAxisID) instanceof RealTimeScale) {
      area.left = chartArea.left;
      area.right = chartArea.right;
    }
    if (yAxisID && controller.getScaleForId(yAxisID) instanceof RealTimeScale) {
      area.top = chartArea.top;
      area.bottom = chartArea.bottom;
    }
    helpers.clipArea(ctx, area);
  },

  afterDatasetDraw(chart) {
    helpers.unclipArea(chart.ctx);
  },

  beforeEvent(chart, args) {
    const streaming = chart.$streaming;
    const event = args.event;

    if (event.type === 'mousemove') {
      // Save mousemove event for reuse
      streaming.lastMouseEvent = event;
    } else if (event.type === 'mouseout') {
      // Remove mousemove event
      delete streaming.lastMouseEvent;
    }
  },

  afterDestroy(chart) {
    const {scales, $streaming: streaming, tooltip} = chart;
    const {canvas, mouseEventListener} = streaming;

    clearTimeout(streaming.mouseEventTimerID);
    delete streaming.mouseEventTimerID;
    delete streaming.lastMouseEvent;

    delete chart.update;
    if (tooltip) {
      delete tooltip.update;
    }

    canvas.removeEventListener('mousedown', mouseEventListener);
    canvas.removeEventListener('mouseup', mouseEventListener);

    helpers.each(scales, scale => {
      if (scale instanceof RealTimeScale) {
        scale.destroy();
      }
    });
  },

  defaults: {
    duration: 10000,
    delay: 0,
    frameRate: 30,
    refresh: 1000,
    onRefresh: null,
    pause: false,
    ttl: undefined
  },

  descriptors: {
    _scriptable: name => name !== 'onRefresh'
  }
};

const registerables = [StreamingPlugin, RealTimeScale];

chart_js.Chart.register(registerables);

return registerables;

}));
