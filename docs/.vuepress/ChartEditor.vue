<script setup>
import {computed, onBeforeUnmount, onMounted, ref, shallowRef, watch} from 'vue';
import {usePageData} from 'vuepress/client';
import * as ChartJS from 'chart.js';
import '../scripts/register.js';
import financialUrl from '../scripts/chartjs-chart-financial.js?url';
import * as Utils from '../scripts/utils.js';

const props = defineProps({code: {type: String, required: true}});
const page = usePageData();
const source = computed(() => 'https://github.com/Burki24/chartjs-plugin-streaming/blob/dev/docs/' + page.value.filePathRelative);
const canvas = ref();
const sections = ref([]);
const active = ref(0);
const actions = shallowRef([]);
const error = ref('');
let chart;
let timer;

function destroy() {
  clearTimeout(timer);
  ChartJS.Chart.getChart(canvas.value)?.destroy();
  chart = null;
  actions.value = [];
}

function run() {
  destroy();
  try {
    // Execute only the local sample and the reader's edits, never URL parameters.
    const script = sections.value.map(part => part.code).join('');
    const sample = {exports: {}};
    new Function('module', 'Chart', 'Utils', '"use strict";\n' + script)(sample, ChartJS.Chart, Utils);
    chart = new ChartJS.Chart(canvas.value, sample.exports.config);
    actions.value = sample.exports.actions || [];
    error.value = '';
  } catch (e) {
    destroy();
    error.value = e.message;
  }
}

function reset() {
  const block = /^\/\/ <block:(\w+)(?::(\d+))?>\r?\n([\s\S]*?)^\/\/ <\/block:\1>/gm;
  const parts = [];
  let start = 0;
  for (const match of props.code.matchAll(block)) {
    parts.push({code: props.code.slice(start, match.index)});
    parts.push({name: match[1], order: Number(match[2] || 0), code: match[3]});
    start = match.index + match[0].length;
  }
  parts.push({code: props.code.slice(start)});
  sections.value = parts;
  active.value = 0;
  run();
}

const tabs = computed(() => sections.value.filter(part => part.name).sort((a, b) => a.order - b.order));
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(run, 500);
}

onMounted(async () => {
  // The vendored financial chart is a browser-only UMD module.
  window.Chart = ChartJS;
  if (props.code.includes("'candlestick'")) {
    // Use the browser branch of the UMD file so it registers on the same Chart.js instance.
    await import(/* @vite-ignore */ financialUrl);
  }
  if (canvas.value) reset();
});
watch(() => props.code, reset);
onBeforeUnmount(destroy);
</script>

<template>
  <div class="chart-editor">
    <div class="chart-view"><canvas ref="canvas" /></div>
    <div class="controls">
      <button v-for="action in actions" :key="action.name" type="button" @click="action.handler(chart)">
        {{ action.name }}
      </button>
    </div>
    <div class="controls">
      <button v-for="(tab, index) in tabs" :key="tab.name" type="button"
              :aria-pressed="index === active" @click="active = index">{{ tab.name }}</button>
      <button type="button" @click="reset">{{ page.lang === 'ja-JP' ? 'リセット' : 'Reset' }}</button>
      <a :href="source">GitHub</a>
    </div>
    <textarea v-if="tabs[active]" v-model="tabs[active].code" :aria-label="tabs[active].name"
              spellcheck="false" rows="16" @input="schedule" />
    <pre v-if="error" role="alert">{{ error }}</pre>
  </div>
</template>

<style scoped>
.chart-view { position: relative; }
.controls { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: .75rem 0; }
button { border: 1px solid currentColor; padding: .25rem .6rem; border-radius: .4rem; cursor: pointer; }
button[aria-pressed="true"] { font-weight: bold; text-decoration: underline; }
textarea { width: 100%; padding: .8rem; font: .9rem/1.5 monospace; background: var(--vp-c-bg-soft); resize: vertical; }
pre { white-space: pre-wrap; }
</style>
