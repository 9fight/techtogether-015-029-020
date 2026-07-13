<script setup>
import { ArrowLeft, CalendarDays, Check, ChevronRight, Clock3, Info, MapPin, Minus, Plus, ShieldCheck, Sparkles, Trophy, Users, Volleyball, X } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import { activitiesApi, activityToForm, formToActivity } from '../api.js'

const props = defineProps({ mode: { type: String, default: 'create' }, activityId: { type: Number, default: 1 }, currentUser: { type: Object, default: null } })
const emit = defineEmits(['back', 'home', 'deleted'])
const isEdit = computed(() => props.mode === 'edit')

const sports = [
  { name: 'ฟุตบอล', emoji: '⚽' }, { name: 'บาสเกตบอล', emoji: '🏀' },
  { name: 'แบดมินตัน', emoji: '🏸' }, { name: 'วิ่ง', emoji: '🏃' },
  { name: 'วอลเลย์บอล', emoji: '🏐' }, { name: 'อื่น ๆ', emoji: '✨' },
]
const levels = ['เล่นสนุก', 'มือใหม่ได้', 'พอเล่นเป็น', 'จริงจัง']
const blankForm = { sport:'ฟุตบอล', title:'', description:'', date:'', startTime:'', endTime:'', location:'', total:5, level:'เล่นสนุก', note:'', approval:false }
const form = ref({ ...blankForm })
const existingRecord = ref(null)
const loadingRecord = ref(isEdit.value)
const pageError = ref('')
const errors = ref({})
const submitting = ref(false)
const success = ref(false)
const showDelete = ref(false)
const draftState = ref('saved')
const draftKey = computed(() => `kickmate_activity_draft:${props.currentUser?.id || 'guest'}:${isEdit.value ? props.activityId : 'new'}`)
let draftTimer

const requiredFields = computed(() => [form.value.sport, form.value.title, form.value.date, form.value.startTime, form.value.endTime, form.value.location])
const progress = computed(() => Math.round(requiredFields.value.filter(Boolean).length / requiredFields.value.length * 100))
function localDate(days = 0) { const date = new Date(); date.setDate(date.getDate() + days); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` }
function shortDate(value) { return new Intl.DateTimeFormat('th-TH',{weekday:'short',day:'numeric',month:'short'}).format(new Date(`${value}T00:00:00`)) }
const minDate = localDate()
const saturdayOffset = computed(() => { const day = new Date().getDay(); return (6-day+7)%7 || 7 })
const quickDates = computed(() => [
  { label:'วันนี้', value:localDate(0), icon:'☀️' },
  { label:'พรุ่งนี้', value:localDate(1), icon:'🌤️' },
  { label:'สุดสัปดาห์', value:localDate(saturdayOffset.value), icon:'✨' },
])
const timePresets = [
  { label:'หลังเลิกเรียน', sub:'ยอดนิยม', start:'16:30', end:'18:00' },
  { label:'ช่วงเย็น', sub:'เล่นสบาย ๆ', start:'17:00', end:'18:30' },
  { label:'ช่วงเช้า', sub:'ก่อนเข้าเรียน', start:'06:30', end:'07:30' },
]
const selectedTimePreset = computed(() => timePresets.findIndex(slot => slot.start===form.value.startTime && slot.end===form.value.endTime))
const formattedDate = computed(() => {
  if (!form.value.date) return 'เลือกวันที่'
  return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${form.value.date}T00:00:00`))
})

function adjustTotal(amount) { form.value.total = Math.min(30, Math.max(2, form.value.total + amount)) }
function chooseDate(value) { form.value.date=value; delete errors.value.date }
function chooseTime(slot) { form.value.startTime=slot.start; form.value.endTime=slot.end; delete errors.value.startTime; delete errors.value.endTime }
function validate() {
  const next = {}
  if (!form.value.title.trim()) next.title = 'ใส่ชื่อกิจกรรมสั้น ๆ เพื่อให้เพื่อนเข้าใจทันที'
  if (!form.value.date) next.date = 'กรุณาเลือกวันที่'
  if (!form.value.startTime) next.startTime = 'เลือกเวลาเริ่ม'
  if (!form.value.endTime) next.endTime = 'เลือกเวลาจบ'
  if (form.value.startTime && form.value.endTime && form.value.endTime <= form.value.startTime) next.endTime = 'เวลาจบต้องอยู่หลังเวลาเริ่ม'
  if (!form.value.location.trim()) next.location = 'กรุณาระบุสถานที่นัดพบ'
  errors.value = next
  return Object.keys(next).length === 0
}
async function publish() {
  if (!validate()) { document.querySelector('.field-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
  submitting.value = true
  pageError.value = ''
  try {
    const payload = formToActivity(form.value, existingRecord.value || {
      host: props.currentUser?.name,
      host_info: props.currentUser?.studentId ? `รหัสนักศึกษา ${props.currentUser.studentId}` : undefined,
    })
    existingRecord.value = isEdit.value
      ? await activitiesApi.update(props.activityId, payload)
      : await activitiesApi.create(payload)
    localStorage.removeItem(draftKey.value)
    draftState.value = 'saved'
    success.value = true
  } catch (error) { pageError.value = error.message }
  finally { submitting.value = false }
}
async function loadActivity() {
  if (!isEdit.value) return
  try {
    existingRecord.value = await activitiesApi.get(props.activityId)
    form.value = activityToForm(existingRecord.value)
    restoreDraft()
  }
  catch (error) { pageError.value = error.message }
  finally { loadingRecord.value = false }
}
async function deleteActivity() {
  submitting.value = true; pageError.value = ''
  try { await activitiesApi.remove(props.activityId); showDelete.value = false; emit('deleted') }
  catch (error) { pageError.value = error.message; showDelete.value = false }
  finally { submitting.value = false }
}
function restoreDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey.value))
    if (saved?.form) form.value = { ...blankForm, ...saved.form }
  } catch { localStorage.removeItem(draftKey.value) }
}
watch(form, value => {
  if (loadingRecord.value) return
  draftState.value = 'saving'
  clearTimeout(draftTimer)
  draftTimer = setTimeout(() => {
    localStorage.setItem(draftKey.value, JSON.stringify({ form:value, savedAt:new Date().toISOString() }))
    draftState.value = 'saved'
  }, 600)
}, { deep:true })
onMounted(() => { if (isEdit.value) loadActivity(); else restoreDraft() })
onBeforeUnmount(() => clearTimeout(draftTimer))
</script>

<template>
  <div class="create-page">
    <header class="create-nav">
      <button class="create-back" @click="emit('back')"><ArrowLeft :size="19" /> {{ isEdit ? 'กลับไปหน้ารายละเอียด' : 'กลับไปหน้ากิจกรรม' }}</button>
      <button class="create-brand" @click="emit('home')"><span class="cp-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
      <div class="save-state"><i></i> {{ draftState === 'saving' ? 'กำลังบันทึกร่าง...' : 'บันทึกร่างอัตโนมัติแล้ว' }}</div>
    </header>

    <main class="create-main">
      <section class="create-heading">
        <div><span><Sparkles :size="14" /> {{ isEdit ? 'EDIT ACTIVITY' : 'CREATE AN ACTIVITY' }}</span><h1>{{ isEdit ? 'แก้ไขนัด' : 'สร้างนัด' }}<br><em>{{ isEdit ? 'ให้ข้อมูลตรงใจ!' : 'แล้วไปเล่นกัน!' }}</em></h1><p v-if="isEdit">ตรวจสอบและอัปเดตข้อมูลให้เพื่อนเข้าใจตรงกัน<br>การเปลี่ยนแปลงจะแจ้งให้สมาชิกทราบ</p><p v-else>ใช้เวลาไม่ถึง 2 นาที บอกข้อมูลสำคัญให้ครบ<br>แล้วรอเพื่อนใหม่เข้าร่วมได้เลย</p></div>
        <div class="form-progress"><div><strong>{{ progress }}%</strong><span>ความพร้อม<br>ก่อนเผยแพร่</span></div><i><b :style="{ width: `${progress}%` }"></b></i><small v-if="progress < 100">กรอกอีกนิดเดียว กิจกรรมของคุณใกล้พร้อมแล้ว</small><small v-else><Check :size="13" /> ข้อมูลสำคัญครบแล้ว พร้อมเผยแพร่!</small></div>
      </section>

      <div v-if="loadingRecord" class="create-record-loading"><i></i><p>กำลังโหลดข้อมูลกิจกรรม...</p></div>
      <div v-else class="create-layout">
        <form class="activity-form" novalidate @submit.prevent="publish">
          <div v-if="pageError" class="create-api-error"><Info /> <span><b>ดำเนินการไม่สำเร็จ</b>{{ pageError }}</span><button type="button" @click="pageError='' "><X /></button></div>
          <section class="form-section">
            <div class="form-section-title"><span>01</span><div><h2>อยากชวนเพื่อนไปทำอะไร?</h2><p>เลือกประเภทและตั้งชื่อให้น่าสนใจ</p></div></div>
            <fieldset class="sport-picker"><legend>ประเภทกิจกรรม</legend><button v-for="sport in sports" :key="sport.name" type="button" :class="{ active: form.sport === sport.name }" @click="form.sport=sport.name"><i>{{ sport.emoji }}</i><span>{{ sport.name }}</span><Check v-if="form.sport===sport.name" :size="15" /></button></fieldset>
            <label class="form-field" :class="{ 'field-error': errors.title }"><span>ชื่อกิจกรรม <b>*</b><small>{{ form.title.length }}/60</small></span><input v-model="form.title" maxlength="60" placeholder="เช่น เย็นนี้ เตะบอลกัน!" @input="delete errors.title" /><em v-if="errors.title"><Info :size="14" /> {{ errors.title }}</em></label>
            <label class="form-field"><span>รายละเอียดเพิ่มเติม <small>{{ form.description.length }}/240</small></span><textarea v-model="form.description" maxlength="240" rows="4" placeholder="บอกบรรยากาศ กติกาสั้น ๆ หรือใครเข้าร่วมได้บ้าง..."></textarea><small class="field-hint">เขียนแบบเป็นกันเอง จะช่วยให้เพื่อนตัดสินใจง่ายขึ้น</small></label>
          </section>

          <section class="form-section">
            <div class="form-section-title"><span>02</span><div><h2>เจอกันที่ไหน เมื่อไหร่?</h2><p>ระบุวัน เวลา และจุดนัดพบให้ชัดเจน</p></div></div>
            <div class="friendly-schedule">
              <div class="schedule-group" :class="{ 'field-error':errors.date }">
                <div class="schedule-label"><span><CalendarDays /> เลือกวันที่ <b>*</b></span><small>เลือกวันที่สะดวกได้เลย</small></div>
                <div class="quick-date-grid"><button v-for="option in quickDates" :key="option.label" type="button" :class="{active:form.date===option.value}" @click="chooseDate(option.value)"><i>{{ option.icon }}</i><span><b>{{ option.label }}</b><small>{{ shortDate(option.value) }}</small></span><Check v-if="form.date===option.value" /></button><label class="custom-date" :class="{active:form.date && !quickDates.some(item=>item.value===form.date)}"><i>📅</i><span><b>วันอื่น ๆ</b><small>{{ form.date && !quickDates.some(item=>item.value===form.date) ? shortDate(form.date) : 'เปิดปฏิทิน' }}</small></span><input v-model="form.date" type="date" :min="minDate" aria-label="เลือกวันอื่นจากปฏิทิน" @input="delete errors.date" /></label></div>
                <em v-if="errors.date"><Info :size="14" /> {{ errors.date }}</em>
              </div>
              <div class="schedule-group" :class="{ 'field-error':errors.startTime || errors.endTime }">
                <div class="schedule-label"><span><Clock3 /> เลือกช่วงเวลา <b>*</b></span><small>ช่วงที่นักศึกษานิยม</small></div>
                <div class="quick-time-grid"><button v-for="(slot,index) in timePresets" :key="slot.label" type="button" :class="{active:selectedTimePreset===index}" @click="chooseTime(slot)"><span><b>{{ slot.label }}</b><small>{{ slot.sub }}</small></span><strong>{{ slot.start }}<i>—</i>{{ slot.end }}</strong><Check v-if="selectedTimePreset===index" /></button></div>
                <div class="custom-time-row"><span>หรือกำหนดเวลาเอง</span><label :class="{error:errors.startTime}"><small>เริ่ม</small><input v-model="form.startTime" type="time" step="900" @input="delete errors.startTime" /></label><i>ถึง</i><label :class="{error:errors.endTime}"><small>จบ</small><input v-model="form.endTime" type="time" step="900" @input="delete errors.endTime" /></label></div>
                <em v-if="errors.startTime || errors.endTime"><Info :size="14" /> {{ errors.startTime || errors.endTime }}</em>
              </div>
            </div>
            <label class="form-field" :class="{ 'field-error': errors.location }"><span>สถานที่นัดพบ <b>*</b></span><div class="input-icon"><MapPin :size="18" /><input v-model="form.location" placeholder="เช่น โดมอเนกประสงค์" @input="delete errors.location" /></div><em v-if="errors.location"><Info :size="14" /> {{ errors.location }}</em></label>
          </section>

          <section class="form-section">
            <div class="form-section-title"><span>03</span><div><h2>ทีมแบบไหนที่คุณต้องการ?</h2><p>กำหนดจำนวนคนและระดับการเล่น</p></div></div>
            <div class="team-settings"><div><label>จำนวนผู้เล่นทั้งหมด</label><div class="number-stepper"><button type="button" aria-label="ลดจำนวน" @click="adjustTotal(-1)"><Minus /></button><strong>{{ form.total }}</strong><span>คน</span><button type="button" aria-label="เพิ่มจำนวน" @click="adjustTotal(1)"><Plus /></button></div><small>รวมตัวคุณแล้ว • สูงสุด 30 คน</small></div><fieldset><legend>ระดับการเล่น</legend><button v-for="level in levels" :key="level" type="button" :class="{ active: form.level===level }" @click="form.level=level">{{ level }}</button></fieldset></div>
            <label class="form-field"><span>สิ่งที่ควรเตรียมมา</span><input v-model="form.note" placeholder="เช่น รองเท้าผ้าใบ น้ำดื่ม ชุดกีฬา" /></label>
            <label class="approval-toggle"><span><ShieldCheck /><span><b>อนุมัติสมาชิกก่อนเข้าร่วม</b><small>คุณจะได้รับคำขอและเลือกอนุมัติทีละคน</small></span></span><input v-model="form.approval" type="checkbox" /><i></i></label>
          </section>

          <div class="mobile-submit"><button type="button" @click="emit('back')">ยกเลิก</button><button type="submit" :disabled="submitting"><span v-if="submitting" class="spinner"></span><template v-else>{{ isEdit ? 'บันทึกการเปลี่ยนแปลง' : 'เผยแพร่กิจกรรม' }} <ChevronRight :size="18" /></template></button></div>
        </form>

        <aside class="create-aside">
          <span class="preview-label">{{ isEdit ? 'ตัวอย่างหลังแก้ไข' : 'ตัวอย่างก่อนเผยแพร่' }}</span>
          <article class="preview-card"><div class="preview-art"><span>{{ form.sport }}</span><div><Volleyball /><i></i></div><small>KICKMATE / OPEN PLAY</small></div><div class="preview-body"><span class="preview-status"><i></i> เปิดรับอีก {{ form.total - 1 }} คน</span><h3>{{ form.title || 'ชื่อกิจกรรมของคุณ' }}</h3><div><span><MapPin :size="16" /> {{ form.location || 'สถานที่นัดพบ' }}</span><span><CalendarDays :size="16" /> {{ formattedDate }}</span><span><Clock3 :size="16" /> {{ form.startTime || '--:--' }} – {{ form.endTime || '--:--' }} น.</span></div><footer><span><i>{{ currentUser?.name?.[0] || 'ค' }}</i> {{ currentUser?.name || 'คุณ' }} (ผู้สร้าง)</span><b>1/{{ form.total }} คน</b></footer></div></article>
          <div class="aside-tip"><Sparkles /><p><b>เคล็ดลับ</b><br>กิจกรรมที่มีชื่อชัดเจนและระบุสถานที่ครบ มักได้สมาชิกเร็วกว่า</p></div>
          <div class="desktop-submit"><button type="button" @click="emit('back')">ยกเลิก</button><button type="button" :disabled="submitting" @click="publish"><span v-if="submitting" class="spinner"></span><template v-else>{{ isEdit ? 'บันทึกการเปลี่ยนแปลง' : 'เผยแพร่กิจกรรม' }} <ChevronRight :size="18" /></template></button></div>
          <button v-if="isEdit" class="delete-activity-button" @click="showDelete=true">ลบกิจกรรมนี้</button>
        </aside>
      </div>
    </main>

    <Transition name="success-pop"><div v-if="success" class="success-modal" @click.self="success=false"><div><button aria-label="ปิด" @click="success=false"><X /></button><span><Check /></span><small>{{ isEdit ? 'CHANGES SAVED' : 'ACTIVITY CREATED' }}</small><h2>{{ isEdit ? 'บันทึกการแก้ไข' : 'สร้างกิจกรรม' }}<br>สำเร็จแล้ว!</h2><p v-if="isEdit">ข้อมูลกิจกรรมเป็นปัจจุบันแล้ว<br>สมาชิกจะเห็นรายละเอียดใหม่ทันที</p><p v-else>กิจกรรมของคุณพร้อมให้เพื่อน ๆ<br>ค้นหาและกดเข้าร่วมแล้ว</p><button class="success-primary" @click="emit('back')">{{ isEdit ? 'กลับหน้ารายละเอียด' : 'ดูกิจกรรมทั้งหมด' }} <ChevronRight :size="18" /></button><button class="success-secondary" @click="success=false">แก้ไขข้อมูลต่อ</button></div></div></Transition>
    <ConfirmModal v-if="showDelete" title="ลบกิจกรรมนี้?" description="กิจกรรมและรายชื่อสมาชิกทั้งหมดจะถูกลบ การดำเนินการนี้ไม่สามารถย้อนกลับได้" confirm-text="ลบกิจกรรม" @close="showDelete=false" @confirm="deleteActivity" />
  </div>
</template>
