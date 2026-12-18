<script setup lang="ts">
import { computed, nextTick, watch, onUnmounted, ref, shallowRef } from 'vue';
import { list, listState, originOf, safeSearch } from './presentation';
import type { Context } from './index';
import { client, read, date, amount } from './data';
import Register from './Register.vue';
import logo from './assets/bcp-white.svg';
import symbol from './assets/bcp-light.svg';
const { context, signal } = defineProps<{
  context: Context;
  signal: AbortSignal;
}>();
const standalone = context.mode === 'standalone';

const adding = context.pathname.replace(/\/$/, '') === list + '/nuevo';
const listing =
  context.accountId !== undefined ||
  context.pathname.replace(/\/$/, '') === list;
const title = adding
  ? 'Nuevo movimiento'
  : listing
    ? 'Movimientos'
    : 'Detalle de movimiento';
const resource = client.resource(() =>
  read(context.pathname, context.accountId, signal),
);
const state = shallowRef(resource.getState());
const unsubscribe = resource.subscribe((next) => {
  if (!signal.aborted) state.value = next;
});
onUnmounted(unsubscribe);
function load() {
  if (!signal.aborted && !state.value.loading)
    void resource.execute().catch(() => {
      /* El recurso publica el error. */
    });
}
load();
const data = computed(() => state.value.data);
const path = context.pathname;
const saved = listState(context.entry?.state, path, context.accountId);
const origin =
  !adding && !standalone ? originOf(context.entry?.state, path) : undefined;
const query = ref(saved?.search ?? '');
if (saved) {
  let frame: number | undefined;
  watch(data, async (result) => {
    if (result?.view !== 'list') return;
    await nextTick();
    if (signal.aborted) return;
    frame = requestAnimationFrame(() => {
      if (signal.aborted) return;
      const limit = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      window.scrollTo(0, Math.min(saved.scrollY, limit));
    });
  });
  onUnmounted(() => {
    if (frame !== undefined) cancelAnimationFrame(frame);
  });
}
const results = computed(() =>
  data.value?.view === 'list'
    ? data.value.items.filter((m) =>
        m.concept.toLowerCase().includes(query.value.trim().toLowerCase()),
      )
    : [],
);
function follow(event: MouseEvent, action: 'open' | 'back' | 'form') {
  if (
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.shiftKey ||
    event.button !== 0
  )
    return;
  event.preventDefault();
  const target = (event.currentTarget as HTMLAnchorElement).pathname;
  if (action === 'open') {
    context.entry?.replace({
      path,
      search: safeSearch(query.value),
      scrollY: Math.max(0, window.scrollY),
    });
    context.navigate(target, { path: target, origin: path });
  } else if (action === 'back' && context.entry) {
    context.entry.back();
  } else {
    context.navigate(target);
  }
}
</script>
<template>
  <div class="bank-movements" :class="{ embedded: !standalone }">
    <header v-if="standalone">
      <div>
        <img :src="logo" width="92" height="24" alt="BCP" /><span
          >Demo · Banca por internet</span
        >
      </div>
    </header>
    <section aria-label="Movimientos">
      <a
        v-if="!listing"
        class="back"
        :href="origin ?? list"
        @click="follow($event, adding ? 'form' : 'back')"
        >←
        {{
          origin && origin !== list
            ? 'Volver a mi cuenta'
            : 'Volver a movimientos'
        }}</a
      >
      <div v-if="standalone || context.accountId === undefined" class="title">
        <h1>{{ !standalone && listing ? 'Todos los movimientos' : title }}</h1>
        <a
          v-if="listing && context.accountId === undefined"
          class="primary"
          href="/movimientos/nuevo"
          @click="follow($event, 'form')"
          ><span aria-hidden="true">＋</span>Registrar</a
        >
      </div>
      <p v-if="context.confirmed" role="status" class="success">
        Movimiento registrado correctamente.
      </p>
      <p v-if="state.loading" role="status" class="loading">
        <span aria-hidden="true"
          ><img :src="symbol" alt="" width="32" height="32" /></span
        >Cargando
        {{ adding ? 'cuentas' : listing ? 'movimientos' : 'movimiento' }}…
      </p>
      <p
        v-else-if="
          data?.view === 'missing' ||
          (!listing &&
            !adding &&
            state.error?.type === 'HTTP' &&
            state.error.status === 404)
        "
        role="alert"
        class="notice"
      >
        Este movimiento no existe.
      </p>
      <div v-else-if="state.error" class="notice problem">
        <svg aria-hidden="true" width="84" height="84" viewBox="0 0 84 84">
          <circle cx="42" cy="42" r="41" fill="#e9faff" />
          <circle
            cx="42"
            cy="42"
            r="27"
            stroke="#0065ff"
            stroke-width="7"
            fill="white"
          />
          <path
            d="M42 29V44 M42 55v.2"
            stroke="#ff7800"
            stroke-linecap="round"
            stroke-width="6"
          />
        </svg>
        <h2>Algo salió mal</h2>
        <p role="alert">No pudimos cargar la información.</p>
        <button class="primary" @click="load">Reintentar</button>
      </div>
      <Register
        v-else-if="data?.view === 'form'"
        :accounts="data.accounts"
        :signal="signal"
        @registered="context.registered"
      />
      <article v-else-if="data?.view === 'detail'">
        <h2>{{ data.item.concept }}</h2>
        <strong :class="data.item.type">{{ amount(data.item) }}</strong>
        <dl>
          <dt>Tipo</dt>
          <dd>{{ data.item.type === 'credit' ? 'Abono' : 'Cargo' }}</dd>
          <dt>Fecha</dt>
          <dd>{{ date(data.item) }}</dd>
          <dt>Cuenta</dt>
          <dd>{{ data.item.accountId }}</dd>
          <dt>Referencia</dt>
          <dd>{{ data.item.id }}</dd>
        </dl>
      </article>
      <template v-else-if="data?.view === 'list'">
        <label v-if="data.items.length" class="search"
          ><svg
            aria-hidden="true"
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15l6 6" /></svg
          ><input
            type="search"
            v-model="query"
            placeholder="Buscar movimiento"
            aria-label="Buscar movimiento"
        /></label>
        <ul v-if="results.length">
          <li v-for="item in results" :key="item.id">
            <a
              :href="list + '/' + encodeURIComponent(item.id)"
              @click="follow($event, 'open')"
              class="row"
            >
              <span aria-hidden="true" class="initial">{{
                Array.from(item.concept)[0]?.toUpperCase()
              }}</span>
              <span class="name"
                >{{ item.concept
                }}<span
                  >{{ date(item) }} ·
                  {{ item.type === 'credit' ? 'Abono' : 'Cargo' }}</span
                ></span
              >
              <strong :class="item.type">{{ amount(item) }}</strong>
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
            </a>
          </li>
        </ul>
        <p v-else class="notice" role="status">
          {{
            data.items.length
              ? 'Sin coincidencias para tu búsqueda.'
              : 'Aún no hay movimientos.'
          }}
        </p>
      </template>
      <small v-if="standalone"
        ><svg
          aria-hidden="true"
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 11v6m0-10v2" /></svg
        >Entorno de demostración con datos ficticios</small
      >
    </section>
  </div>
</template>
