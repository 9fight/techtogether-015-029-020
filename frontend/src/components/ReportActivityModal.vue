<script setup>
import { Check, Flag, X } from '@lucide/vue'
import { ref } from 'vue'
import { activitiesApi } from '../api.js'

const props = defineProps({ activityId: { type: Number, required: true }, activityTitle: { type: String, default: 'กิจกรรมนี้' } })
const emit = defineEmits(['close', 'submitted'])
const reasons = ['ข้อมูลไม่ถูกต้อง', 'เนื้อหาไม่เหมาะสม', 'กิจกรรมอันตราย', 'สแปมหรือโฆษณา', 'เหตุผลอื่น ๆ']
const selected = ref('')
const detail = ref('')
const error = ref(false)
const submitting = ref(false)
const submitError = ref('')
async function submit() {
  if (!selected.value) { error.value = true; return }
  submitting.value = true; submitError.value = ''
  try {
    await activitiesApi.report(props.activityId, { reason: selected.value, detail: detail.value })
    emit('submitted')
  } catch (requestError) { submitError.value = requestError.message }
  finally { submitting.value = false }
}
</script>

<template>
  <Transition name="system-modal">
    <div class="system-modal-backdrop" @click.self="emit('close')">
      <section class="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <button class="modal-close" aria-label="ปิด" @click="emit('close')"><X /></button>
        <span class="report-icon"><Flag /></span><small>REPORT ACTIVITY</small>
        <h2 id="report-title">รายงานกิจกรรม</h2><p>ช่วยบอกเราว่า “{{ activityTitle }}” มีปัญหาอย่างไร</p>
        <fieldset :class="{ error }"><legend>เลือกเหตุผล <b>*</b></legend><button v-for="reason in reasons" :key="reason" type="button" :class="{ active:selected===reason }" @click="selected=reason;error=false"><i><Check v-if="selected===reason" /></i>{{ reason }}</button><em v-if="error">กรุณาเลือกเหตุผลก่อนส่งรายงาน</em></fieldset>
        <label><span>รายละเอียดเพิ่มเติม <small>{{ detail.length }}/200</small></span><textarea v-model="detail" maxlength="200" rows="3" placeholder="อธิบายเพิ่มเติมเพื่อช่วยให้เราตรวจสอบได้เร็วขึ้น..."></textarea></label>
        <div class="report-note">ข้อมูลผู้รายงานจะถูกเก็บเป็นความลับ</div>
        <div v-if="submitError" class="auth-error">{{ submitError }}</div>
        <footer><button @click="emit('close')">ยกเลิก</button><button :disabled="!selected || submitting" @click="submit">{{ submitting ? 'กำลังบันทึก...' : 'ส่งรายงาน' }}</button></footer>
      </section>
    </div>
  </Transition>
</template>
