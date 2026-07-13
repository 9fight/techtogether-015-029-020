<script setup>
import { ArrowLeft, CalendarDays, CheckCheck, ChevronRight, Clock3, Image, Info, MapPin, Menu, MessageCircle, MoreHorizontal, Paperclip, Search, Send, Smile, Sparkles, Volleyball, X } from '@lucide/vue'
import { computed, nextTick, onMounted, ref } from 'vue'
import { activitiesApi, formatThaiDate, messagesApi } from '../api.js'

const props = defineProps({ conversationId: { type: Number, default: 1 }, currentUser: { type: Object, default: null } })
const emit = defineEmits(['back', 'home', 'select'])
const draft = ref('')
const query = ref('')
const emojiOpen = ref(false)
const moreOpen = ref(false)
const sidebarOpen = ref(false)
const messageArea = ref(null)
const fileInput = ref(null)
const imageInput = ref(null)
const selectedAttachment = ref(null)
const chatNotice = ref('')
const conversations = ref([])
const messages = ref([])
const activityDetails = ref(null)
const loading = ref(true)
const loadError = ref('')
const colors = ['#b7ff35','#75f29a','#e6f66c','#a8e7ff','#d9c0ff','#ffd89b']
const emptyConversation = { id:props.conversationId,name:'',initial:'?',activity:'',preview:'ยังไม่มีข้อความ',time:'',online:false,unread:0,color:colors[0] }
const current = computed(() => conversations.value.find(c => c.id === props.conversationId) || emptyConversation)
const filteredConversations = computed(() => conversations.value.filter(c => `${c.name} ${c.activity}`.toLowerCase().includes(query.value.toLowerCase())))
const activityInfo = computed(() => activityDetails.value
  ? [activityDetails.value.place, formatThaiDate(activityDetails.value.date), activityDetails.value.time]
  : ['กำลังโหลด...','',''])

function formatMessage(row) {
  return { id:row.id, from:row.sender === props.currentUser?.name ? 'me' : 'them', text:row.body, attachment:row.attachment_id ? { id:row.attachment_id,name:row.attachment_name,type:row.attachment_type,size:row.attachment_size } : null, time:new Intl.DateTimeFormat('th-TH',{hour:'2-digit',minute:'2-digit'}).format(new Date(row.created_at)) }
}
async function loadChat() {
  loading.value=true; loadError.value=''
  try {
    const [conversationRows,messageRows,activity] = await Promise.all([messagesApi.conversations(),messagesApi.list(props.conversationId),activitiesApi.get(props.conversationId)])
    conversations.value = conversationRows.map((item,index) => ({ id:item.id,name:item.name,initial:item.name?.[0] || '?',activity:item.activity,preview:item.last_message || 'ยังไม่มีข้อความ',time:item.last_message_at ? new Intl.DateTimeFormat('th-TH',{hour:'2-digit',minute:'2-digit'}).format(new Date(item.last_message_at)) : '',online:false,unread:0,color:colors[index%colors.length] }))
    messages.value = messageRows.map(formatMessage)
    activityDetails.value = activity
  } catch (error) { loadError.value=error.message }
  finally { loading.value=false }
}

async function send() {
  const text = draft.value.trim()
  if (!text && !selectedAttachment.value) return
  try {
    const saved = await messagesApi.send(props.conversationId, text, selectedAttachment.value)
    messages.value.push(formatMessage(saved)); draft.value = ''; selectedAttachment.value = null; emojiOpen.value = false
    const conversation = conversations.value.find(item => item.id === props.conversationId)
    if (conversation) { conversation.preview=saved.body; conversation.time=formatMessage(saved).time }
  } catch (error) { loadError.value=error.message; return }
  await nextTick(); messageArea.value?.scrollTo({ top:messageArea.value.scrollHeight, behavior:'smooth' })
}
function addEmoji(emoji) { draft.value += emoji; emojiOpen.value=false }
function chooseConversation(id) { sidebarOpen.value=false; emit('select',id) }
function chooseAttachment(kind) { (kind === 'image' ? imageInput.value : fileInput.value)?.click() }
function readAttachment(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (file.size > 5 * 1024 * 1024) { chatNotice.value = 'ไฟล์ต้องมีขนาดไม่เกิน 5 MB'; setTimeout(() => chatNotice.value='',2500); return }
  const reader = new FileReader()
  reader.onload = () => { selectedAttachment.value = { name:file.name, type:file.type || 'application/octet-stream', data:String(reader.result).split(',')[1] } }
  reader.readAsDataURL(file)
}
async function openAttachment(attachment) {
  try {
    const blob = await messagesApi.downloadAttachment(attachment.id)
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) { chatNotice.value=error.message; setTimeout(() => chatNotice.value='',2500) }
}
onMounted(loadChat)
</script>

<template>
  <div class="chat-page">
    <header class="chat-nav">
      <button class="chat-back" @click="emit('back')"><ArrowLeft :size="19" /> กลับหน้ากิจกรรม</button>
      <button class="chat-brand" @click="emit('home')"><span class="ch-logo"><i></i><i></i><i></i></span><b>KickMate</b><span>Messages</span></button>
      <div class="chat-more-wrap"><span><i></i> เชื่อมต่อฐานข้อมูล</span><button @click="moreOpen=!moreOpen"><MoreHorizontal /></button><div v-if="moreOpen" class="chat-more-menu"><button @click="moreOpen=false;loadChat()">โหลดข้อความใหม่</button><button @click="moreOpen=false;emit('back')">ดูรายละเอียดกิจกรรม</button></div></div>
    </header>

    <main class="chat-shell">
      <aside class="conversation-sidebar" :class="{open:sidebarOpen}">
        <div class="conversation-title"><div><span>ข้อความ</span><h1>แชตของฉัน</h1></div><button class="close-conversations" @click="sidebarOpen=false"><X /></button></div>
        <label class="conversation-search"><Search /><input v-model="query" placeholder="ค้นหาแชต..." /></label>
        <div class="conversation-filter"><button class="active">กิจกรรมทั้งหมด</button></div>
        <div class="conversation-list">
          <button v-for="chat in filteredConversations" :key="chat.id" :class="{active:chat.id===conversationId}" @click="chooseConversation(chat.id)">
            <span class="chat-avatar" :style="{background:chat.color}">{{ chat.initial }}<i v-if="chat.online"></i></span>
            <span class="chat-preview"><span><b>{{ chat.name }}</b><small>{{ chat.time }}</small></span><em>{{ chat.activity }}</em><p>{{ chat.preview }}</p></span><strong v-if="chat.unread">{{ chat.unread }}</strong>
          </button>
        </div>
        <div v-if="!filteredConversations.length" class="no-conversation"><Search /><b>ไม่พบแชตที่ค้นหา</b></div>
      </aside>

      <section v-if="loading" class="message-panel chat-state"><i></i><p>กำลังโหลดข้อความ...</p></section>
      <section v-else-if="loadError" class="message-panel chat-state error"><Info/><h2>โหลดแชตไม่สำเร็จ</h2><p>{{ loadError }}</p><button @click="loadChat">ลองอีกครั้ง</button></section>
      <section v-else class="message-panel">
        <header class="message-header">
          <button class="open-conversations" @click="sidebarOpen=true"><Menu /></button>
          <span class="chat-avatar" :style="{background:current.color}">{{ current.initial }}<i v-if="current.online"></i></span>
          <div><h2>{{ current.name }}</h2><p><i></i> ผู้สร้างกิจกรรม</p></div>
          <button class="message-info"><Info /></button>
        </header>

        <div ref="messageArea" class="message-area">
          <div class="activity-chat-label"><span><Volleyball /></span><div><small>สนทนาเกี่ยวกับกิจกรรม</small><b>{{ current.activity }}</b></div><button @click="emit('back')">ดูรายละเอียด <ChevronRight /></button></div>
          <div class="date-divider"><span>วันนี้</span></div>
          <div v-if="!messages.length" class="empty-messages"><MessageCircle/><b>เริ่มบทสนทนาแรกได้เลย</b><p>สอบถามรายละเอียดกิจกรรมกับ {{ current.name }}</p></div>
          <div v-for="(message,index) in messages" :key="index" class="message-row" :class="message.from">
            <span v-if="message.from==='them'" class="mini-chat-avatar" :style="{background:current.color}">{{ current.initial }}</span>
            <div><p v-if="message.text">{{ message.text }}</p><button v-if="message.attachment" class="chat-attachment" @click="openAttachment(message.attachment)"><Image v-if="message.attachment.type?.startsWith('image/')" /><Paperclip v-else /><span><b>{{ message.attachment.name }}</b><small>{{ Math.ceil(message.attachment.size/1024) }} KB • เปิดไฟล์</small></span></button><span>{{ message.time }} <CheckCheck v-if="message.from==='me'" /></span></div>
          </div>
        </div>

        <footer class="message-composer">
          <input ref="fileInput" hidden type="file" @change="readAttachment" /><input ref="imageInput" hidden type="file" accept="image/*" @change="readAttachment" />
          <div class="attachment-row"><button @click="chooseAttachment('file')"><Paperclip /> แนบไฟล์</button><button @click="chooseAttachment('image')"><Image /> รูปภาพ</button></div>
          <div v-if="selectedAttachment" class="selected-attachment"><Paperclip/><span><b>{{ selectedAttachment.name }}</b><small>พร้อมส่งพร้อมข้อความ</small></span><button @click="selectedAttachment=null"><X/></button></div>
          <div class="composer-box"><textarea v-model="draft" rows="1" placeholder="พิมพ์ข้อความถึงเพื่อน..." @keydown.enter.exact.prevent="send"></textarea><button class="emoji-button" @click="emojiOpen=!emojiOpen"><Smile /></button><button class="send-button" :disabled="!draft.trim() && !selectedAttachment" @click="send"><Send /></button><Transition name="emoji-pop"><div v-if="emojiOpen" class="emoji-picker"><button v-for="emoji in ['👋','⚽','👍','😊','🔥','💚','🏃','🏀']" :key="emoji" @click="addEmoji(emoji)">{{emoji}}</button></div></Transition></div>
          <small>กด Enter เพื่อส่ง • กรุณาพูดคุยอย่างสุภาพ</small>
        </footer>
      </section>

      <aside class="chat-context">
        <span class="context-label"><Sparkles /> ACTIVITY INFO</span>
        <div class="context-poster"><span>{{ activityDetails?.sport || 'กิจกรรม' }}</span><Volleyball /><small>KICKMATE<br>OPEN PLAY</small></div>
        <h3>{{ current.activity }}</h3>
        <div class="context-info"><span><MapPin />{{ activityInfo[0] }}</span><span><CalendarDays />{{ activityInfo[1] }}</span><span><Clock3 />{{ activityInfo[2] }}</span></div>
        <button @click="emit('back')">ดูรายละเอียดกิจกรรม <ChevronRight /></button>
        <div class="chat-safety"><Sparkles /><p><b>คุยกันอย่างปลอดภัย</b><br>ไม่นัดหมายนอกพื้นที่วิทยาลัยโดยไม่แจ้งผู้ดูแล</p></div>
      </aside>
    </main>
    <Transition name="toast"><div v-if="chatNotice" class="join-toast">{{ chatNotice }}</div></Transition>
  </div>
</template>
