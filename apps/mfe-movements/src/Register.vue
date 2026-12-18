<script setup lang="ts">
import { computed, ref } from 'vue';
import { isHttpClientError } from '@bank/http-client';
import { cents, register, type Account, type Entry } from './data';
const props = defineProps<{ accounts: Account[]; signal: AbortSignal }>();
const emit = defineEmits<{ registered: [accountId: string] }>();
const accountId = ref(''),
  concept = ref(''),
  value = ref(''),
  type = ref<Entry['type'] | ''>('');
const account = computed(() =>
  props.accounts.find((a) => a.id === accountId.value),
);
const attempted = ref(false);
const status = ref<'idle' | 'saving' | 'rejected' | 'uncertain' | 'saved'>(
  'idle',
);
const locked = computed(() =>
  ['saving', 'uncertain', 'saved'].includes(status.value),
);
const errors = computed(() => ({
  account: !account.value ? 'Selecciona una cuenta.' : '',
  type: !type.value ? 'Elige cargo o abono.' : '',
  amount: !cents(value.value)
    ? 'Ingresa un importe positivo con hasta dos decimales.'
    : '',
  concept: !concept.value.trim() ? 'Escribe un concepto.' : '',
}));
async function submit() {
  if (locked.value || props.signal.aborted) return;
  attempted.value = true;
  if (!type.value || Object.values(errors.value).some(Boolean)) return;
  status.value = 'saving';
  try {
    await register({
      accountId: accountId.value,
      type: type.value,
      amountCents: cents(value.value),
      concept: concept.value.trim(),
    });
  } catch (error) {
    if (props.signal.aborted) return;
    status.value =
      isHttpClientError(error) &&
      error.type === 'HTTP' &&
      [400, 404].includes(error.status)
        ? 'rejected'
        : 'uncertain';
    return;
  }
  status.value = 'saved';
  if (!props.signal.aborted) emit('registered', accountId.value);
}
</script>
<template>
  <p v-if="!accounts.length" role="status" class="notice">
    No hay cuentas disponibles para registrar movimientos.
  </p>
  <form v-else @submit.prevent="submit" novalidate>
    <fieldset :disabled="locked">
      <label class="field account-field"
        ><span>Cuenta</span
        ><select
          v-model="accountId"
          :aria-invalid="attempted && !!errors.account"
        >
          <option value="">Selecciona una cuenta</option>
          <option v-for="a in accounts" :key="a.id" :value="a.id">
            {{ a.name }} · {{ a.currency }}
          </option></select
        ><span v-if="attempted && errors.account" role="alert">{{
          errors.account
        }}</span></label
      >
      <fieldset class="choice" :aria-invalid="attempted && !!errors.type">
        <legend>Tipo de movimiento</legend>
        <label
          ><input
            v-model="type"
            type="radio"
            name="type"
            value="debit"
          />Cargo</label
        >
        <label
          ><input
            v-model="type"
            type="radio"
            name="type"
            value="credit"
          />Abono</label
        >
        <span v-if="attempted && errors.type" role="alert">{{
          errors.type
        }}</span>
      </fieldset>
      <label class="field"
        ><span>Importe {{ account ? 'en ' + account.currency : '' }}</span
        ><input
          v-model="value"
          inputmode="decimal"
          placeholder="0.00"
          :aria-invalid="attempted && !!errors.amount"
        /><span v-if="attempted && errors.amount" role="alert">{{
          errors.amount
        }}</span></label
      >
      <label class="field"
        ><span>Concepto</span
        ><input
          v-model="concept"
          aria-describedby="concept-hint"
          placeholder="Ej. Compra en mercado"
          :aria-invalid="attempted && !!errors.concept"
        /><span v-if="attempted && errors.concept" role="alert">{{
          errors.concept
        }}</span></label
      >
      <span id="concept-hint"
        >El concepto será público. Escribe solo datos ficticios.</span
      >
      <button class="primary" :disabled="locked" type="submit">
        Registrar movimiento
      </button>
    </fieldset>
    <p v-if="status === 'saving'" role="status">Registrando movimiento…</p>
    <p v-if="status === 'rejected'" role="alert">
      Registro rechazado. Revisa la cuenta y el importe.
    </p>
    <p v-if="status === 'uncertain'" role="alert">
      No pudimos confirmar el registro. Revisa el listado antes de volver a
      registrar.
    </p>
  </form>
</template>
