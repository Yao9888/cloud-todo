import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { exportTasksToExcel, importTasksFromExcel } from '../utils/export'

// 任务数据结构
const createTask = (title, dueDate = null) => ({
  id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
  title,
  description: '',
  completed: false,
  dueDate, // 格式：YYYY-MM-DD
  priority: 'normal', // low, normal, high, urgent
  tags: [],
  subtasks: [],
  createdAt: new Date().toISOString(),
  completedAt: null,
  reminders: [],
  repeatRule: null // { type: 'daily' | 'weekly' | 'monthly', interval: 1 }
})

export const useTaskStore = defineStore('tasks', () => {
  // 任务列表
  const tasks = ref([])
  
  // 筛选状态
  const filterStatus = ref('all') // all, active, completed
  const filterPriority = ref('all') // all, low, normal, high, urgent
  const filterTag = ref('all')
  const searchQuery = ref('')
  const viewMode = ref('list') // list, calendar
  
  // 计算属性 - 所有标签
  const allTags = computed(() => {
    const tagSet = new Set()
    tasks.value.forEach(task => {
      task.tags.forEach(tag => tagSet.add(tag))
    })
    return Array.from(tagSet).sort()
  })
  
  // 计算属性 - 筛选后的任务
  const filteredTasks = computed(() => {
    // 获取今天的日期（本地时间）
    const today = new Date()
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    
    console.log('=== 筛选任务 ===')
    console.log('今天日期:', todayStr)
    
    let result = tasks.value.filter(task => {
      // 状态筛选
      if (filterStatus.value === 'active' && task.completed) return false
      if (filterStatus.value === 'completed' && !task.completed) return false
      
      // 优先级筛选
      if (filterPriority.value !== 'all' && task.priority !== filterPriority.value) return false
      
      // 标签筛选
      if (filterTag.value !== 'all' && !task.tags.includes(filterTag.value)) return false
      
      // 搜索
      if (searchQuery.value) {
        const query = searchQuery.value.toLowerCase()
        const matchTitle = task.title.toLowerCase().includes(query)
        const matchDesc = task.description.toLowerCase().includes(query)
        const matchTag = task.tags.some(tag => tag.toLowerCase().includes(query))
        if (!matchTitle && !matchDesc && !matchTag) return false
      }
      
      // 日期筛选逻辑：
      // 1. 未完成任务：只显示今天及之前到期的，未来日期的不显示
      if (!task.completed && task.dueDate && task.dueDate > todayStr) {
        console.log(`过滤 [${task.title}]: 未来日期的未完成任务 (${task.dueDate})`)
        return false
      }
      
      // 2. 已完成任务：只要是今天完成的，都显示
      //    昨天及之前完成的不显示
      if (task.completed) {
        if (!task.completedAt) {
          console.log(`过滤 [${task.title}]: 已完成但没有完成时间`)
          return false
        }
        const completedDate = task.completedAt.split('T')[0]
        if (completedDate < todayStr) {
          console.log(`过滤 [${task.title}]: 昨天或之前完成的 (${completedDate})`)
          return false
        }
        console.log(`保留 [${task.title}]: 今天完成的 (${completedDate})`)
      }
      
      return true
    })
    
    // 排序：未完成的任务在前，已完成的任务在后
    result.sort((a, b) => {
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1
      }
      // 同状态下按创建时间倒序
      return new Date(b.createdAt) - new Date(a.createdAt)
    })
    
    console.log('筛选后任务数:', result.length)
    console.log('================')
    
    return result
  })
  
  // 计算属性 - 统计信息
  const stats = computed(() => {
    const total = tasks.value.length
    const completed = tasks.value.filter(t => t.completed).length
    const active = total - completed
    const overdue = tasks.value.filter(t => {
      if (!t.dueDate || t.completed) return false
      return new Date(t.dueDate) < new Date(new Date().toDateString())
    }).length
    
    return { total, completed, active, overdue }
  })
  
  // 添加任务
  function addTask(title, dueDate = null) {
    const task = createTask(title, dueDate)
    tasks.value.unshift(task)
    saveTasks()
    return task
  }
  
  // 更新任务
  function updateTask(id, updates) {
    const task = tasks.value.find(t => t.id === id)
    if (task) {
      Object.assign(task, updates)
      saveTasks()
    }
  }
  
  // 删除任务
  function deleteTask(id) {
    const index = tasks.value.findIndex(t => t.id === id)
    if (index !== -1) {
      tasks.value.splice(index, 1)
      saveTasks()
    }
  }
  
  // 切换任务完成状态
  function toggleTask(id) {
    const task = tasks.value.find(t => t.id === id)
    if (task) {
      task.completed = !task.completed
      // 使用本地时间记录完成时间
      if (task.completed) {
        const now = new Date()
        const year = now.getFullYear()
        const month = String(now.getMonth() + 1).padStart(2, '0')
        const day = String(now.getDate()).padStart(2, '0')
        const hours = String(now.getHours()).padStart(2, '0')
        const minutes = String(now.getMinutes()).padStart(2, '0')
        task.completedAt = `${year}-${month}-${day}T${hours}:${minutes}`
      } else {
        task.completedAt = null
      }
      saveTasks()
    }
  }
  
  // 添加子任务
  function addSubtask(taskId, title) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      task.subtasks.push({
        id: Date.now().toString(),
        title,
        completed: false
      })
      saveTasks()
    }
  }
  
  // 切换子任务状态
  function toggleSubtask(taskId, subtaskId) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      const subtask = task.subtasks.find(st => st.id === subtaskId)
      if (subtask) {
        subtask.completed = !subtask.completed
        saveTasks()
      }
    }
  }
  
  // 删除子任务
  function deleteSubtask(taskId, subtaskId) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      const index = task.subtasks.findIndex(st => st.id === subtaskId)
      if (index !== -1) {
        task.subtasks.splice(index, 1)
        saveTasks()
      }
    }
  }
  
  // 添加标签到任务
  function addTagToTask(taskId, tag) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task && !task.tags.includes(tag)) {
      task.tags.push(tag)
      saveTasks()
    }
  }
  
  // 从任务移除标签
  function removeTagFromTask(taskId, tag) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      task.tags = task.tags.filter(t => t !== tag)
      saveTasks()
    }
  }
  
  // 拖拽排序
  function reorderTasks(fromIndex, toIndex) {
    const filtered = filteredTasks.value
    const fromTask = filtered[fromIndex]
    const toTask = filtered[toIndex]
    
    const actualFromIndex = tasks.value.indexOf(fromTask)
    const actualToIndex = tasks.value.indexOf(toTask)
    
    if (actualFromIndex !== -1 && actualToIndex !== -1) {
      tasks.value.splice(actualFromIndex, 1)
      tasks.value.splice(actualToIndex, 0, fromTask)
      saveTasks()
    }
  }
  
  // 导出任务数据
  function exportTasks(format = 'json') {
    if (format === 'json') {
      const data = JSON.stringify(tasks.value, null, 2)
      const blob = new Blob([data], { type: 'application/json' })
      downloadBlob(blob, `ticking-todo-${new Date().toISOString().split('T')[0]}.json`)
    } else if (format === 'excel') {
      exportTasksToExcel(tasks.value)
    }
  }
  
  // 导入任务数据
  async function importTasksData(file, format = 'json') {
    try {
      if (format === 'json') {
        const text = await file.text()
        const imported = JSON.parse(text)
        if (Array.isArray(imported)) {
          tasks.value = [...tasks.value, ...imported]
          saveTasks()
          return { success: true, count: imported.length }
        }
      } else if (format === 'excel') {
        const imported = await importTasksFromExcel(file)
        if (Array.isArray(imported)) {
          tasks.value = [...tasks.value, ...imported]
          saveTasks()
          return { success: true, count: imported.length }
        }
      }
      return { success: false, error: 'Invalid format' }
    } catch (e) {
      return { success: false, error: e.message }
    }
  }
  
  // 保存到 localStorage
  function saveTasks() {
    localStorage.setItem('ticking-tasks', JSON.stringify(tasks.value))
  }
  
  // 从 localStorage 加载
  function loadTasks() {
    const saved = localStorage.getItem('ticking-tasks')
    if (saved) {
      try {
        tasks.value = JSON.parse(saved)
      } catch (e) {
        console.error('Failed to load tasks:', e)
      }
    }
  }
  
  // 初始化
  loadTasks()
  
  return {
    tasks,
    filterStatus,
    filterPriority,
    filterTag,
    searchQuery,
    viewMode,
    filteredTasks,
    allTags,
    stats,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addTagToTask,
    removeTagFromTask,
    reorderTasks,
    exportTasks,
    importTasks: importTasksData,
    saveTasks
  }
})

// 辅助函数：下载 blob
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
