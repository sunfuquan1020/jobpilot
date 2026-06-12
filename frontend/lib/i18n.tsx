'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

export type Lang = 'zh' | 'en'

const STORAGE_KEY = 'jobpilot_lang'

type Dict = Record<string, string>

const zh: Dict = {
  // Common
  loading: '加载中...',
  save: '保存',
  saving: '保存中...',
  cancel: '取消',
  edit: '编辑',
  copy: '复制',
  copied: '已复制',
  send: '发送',
  back: '返回',
  today: '今天',
  daysAgo: '{n} 天前',
  notFilled: '未填写',
  error: '出错了，请稍后重试',

  // Nav
  navJobs: '职位推荐',
  navResume: '我的简历',
  navProfile: '个人档案',
  navAgent: 'AI助手',
  navApplications: '投递记录',
  navMessages: '消息',
  navFeedback: '反馈',
  navSettings: '设置',
  aiProviderLabel: 'AI Provider',

  // Jobs
  jobsTitle: '职位推荐',
  jobsSubtitle: '基于你的简历智能匹配最适合的岗位',
  jobsSearchPlaceholder: '搜索职位、公司、技能...',
  srcAll: '全部推荐',
  srcSmart: '智能推荐',
  srcLinkedin: 'LinkedIn',
  srcExternal: '外部职位',
  jobsCount: '{n} 个职位',
  noJobs: '没有找到匹配的职位',
  addJobUrl: '+ 添加职位',
  addJobUrlTitle: '通过链接添加职位',
  addJobUrlDesc: '粘贴职位详情页 URL，AI 将自动分析岗位的关键要求',
  addJobUrlPlaceholder: 'https://example.com/jobs/...',
  analyzing: 'AI 分析中...',
  addJobUrlBtn: '智能分析并添加',
  addJobFailed: '分析失败，请检查链接后重试',

  // JobCard
  applyBtn: 'AI 投递',
  appliedBtn: '已投递',
  applyingBtn: '投递中...',
  salaryNA: '薪资面议',
  remoteTag: '远程',

  // Job detail
  backToList: '返回列表',
  jobNotFound: '职位不存在',
  jobDescription: '职位描述',
  jobRequirements: '任职要求',
  jobSkills: '所需技能',
  applyMarked: '✓ 已标记投递',
  applyOneClick: 'AI 一键投递',
  openOriginal: '查看原始职位',

  // Resume list
  resumeTitle: '我的简历',
  resumeSubtitle: '上传简历以获得智能职位匹配和 AI 分析',
  uploadResume: '+ 上传简历',
  noResumeTitle: '还没有上传简历',
  noResumeDesc: '上传简历后，AI 将自动分析并匹配最适合你的职位',
  uploadNow: '立即上传',
  targetRole: '目标岗位',
  viewDetail: '查看详情',
  visualAnalysis: '可视化分析',
  scoreOverall: '综合',
  scoreCompleteness: '完整度',
  scoreKeywords: '关键词',
  statusReady: '已解析',
  statusProcessing: '处理中',
  statusError: '错误',

  // Resume detail
  resumeNotFound: '简历不存在',
  resumeDetailTitle: '简历详情',
  resumeScoreSection: '简历评分',
  resumeScoreOutOf: '综合评分 / 100',
  scoreQuantification: '量化描述',
  scoreKeywordCoverage: '关键词覆盖',
  scoreFormat: '格式规范',
  resumeBasicInfo: '基本信息',
  resumeSkillTags: '技能标签',
  resumeEducation: '教育经历',
  resumeExperience: '工作/实习经历',
  presentLabel: '至今',

  // Visualization
  vizTitle: '简历可视化分析',
  vizSubtitle: '直观展示你的经历、技能结构和职业路径',
  vizLoadFailed: '加载可视化数据失败',
  vizNoData: '数据不存在',
  vizEmpty: '暂无可视化数据，请确认简历已成功解析',
  vizTimeline: '经历时间轴',
  vizSkillFreq: '技能使用频次',
  vizSkillMatrix: '技能水平矩阵',
  vizSkillCol: '技能',
  vizExpTreemap: '工作经历分布',
  vizMonths: '月',
  vizDuration: '时长',
  catEducation: '教育',
  catInternship: '实习',
  catWork: '工作',

  // Resume upload
  uploadTitle: '上传简历',
  uploadSubtitle: '支持 PDF / DOCX 格式，AI 将自动解析关键信息',
  uploadDrop: '拖拽文件到此处，或点击选择',
  uploadTargetRoleLabel: '目标岗位（可选）',
  uploadTargetRolePlaceholder: '如：数据分析师、前端工程师',
  uploadBtn: '上传并解析',
  uploading: '解析中...',
  uploadFailed: '上传失败，请重试',

  // Applications
  appsTitle: '投递记录',
  appsSubtitle: '追踪所有职位投递的进展',
  statTotal: '总投递',
  statInterview: '面试中',
  statOffer: '已拿 Offer',
  noAppsTitle: '还没有投递记录',
  noAppsDesc: '在职位列表中点击"AI 投递"开始求职',
  browseJobs: '浏览职位',
  appliedSuffix: '投递',
  statusApplied: '已投递',
  statusInterview: '面试中',
  statusOffer: '已拿到Offer',
  statusRejected: '未通过',

  // Profile
  profileTitle: '个人档案',
  fieldName: '姓名',
  fieldEmail: '邮箱',
  fieldPhone: '电话',
  fieldLocation: '所在地',
  fieldLinkedin: 'LinkedIn',
  fieldTargetRole: '目标岗位',
  fieldTargetLocation: '目标城市',
  fieldBio: '自我介绍',

  // Agent
  agentTitle: 'AI 求职助手',
  agentSubtitle: '基于你的简历提供个性化建议',
  agentTabChat: '智能对话',
  agentTabAutofill: '自动填表',
  noResumeOption: '不选择简历',
  agentWelcome:
    '你好！我是 JobPilot AI 助手 🚀\n\n我可以帮你：\n• 分析简历优化方向\n• 解释职位匹配原因\n• 生成面试练习题\n• 制定求职行动计划\n\n有什么可以帮助你的？',
  agentInputPlaceholder: '输入问题，或选择上方快捷提示...',
  agentUnavailable: '抱歉，AI 服务暂时不可用，请稍后重试。',
  quickPrompt1: '帮我分析一下我的简历有哪些不足',
  quickPrompt2: '根据我的技能，推荐适合我的岗位类型',
  quickPrompt3: '帮我生成这周的求职行动计划',
  quickPrompt4: '给我出几道常见面试题',

  // Autofill
  autofillTitle: '申请表自动填写',
  autofillDesc: '粘贴公司官网申请页链接（如 Workday / Greenhouse），AI 将解析表单并用你的档案与简历生成填写内容',
  autofillUrlPlaceholder: 'https://company.workday.com/careers/apply/...',
  autofillResumeLabel: '使用简历',
  autofillBtn: '解析并生成填写内容',
  autofillRunning: '解析表单中...',
  autofillFailed: '解析失败，请确认链接可访问后重试',
  autofillFieldCol: '表单字段',
  autofillValueCol: '建议填写值',
  autofillEmpty: '未在该页面检测到表单字段。部分网站（如需登录的 Workday）需先打开申请表单页再复制链接。',
  autofillBookmarklet: '一键填充书签',
  autofillBookmarkletTip: '将下方按钮拖入浏览器书签栏；在申请页面点击该书签即可自动填充表单',
  autofillCopyAll: '复制全部',

  // Messages
  messagesTitle: '消息',
  messagesSubtitle: '系统通知与求职提醒',
  noMessages: '暂无消息',
  markRead: '标记已读',
  markAllRead: '全部已读',

  // Feedback
  feedbackTitle: '反馈',
  feedbackSubtitle: '告诉我们你的建议，帮助 JobPilot 变得更好',
  feedbackCategory: '类型',
  feedbackCatSuggestion: '功能建议',
  feedbackCatBug: '问题反馈',
  feedbackCatOther: '其他',
  feedbackPlaceholder: '写下你的反馈...',
  feedbackSubmit: '提交反馈',
  feedbackThanks: '感谢你的反馈！',

  // Settings
  settingsTitle: '设置',
  settingsSubtitle: '语言、AI 模型与服务配置',
  settingsLanguage: '界面语言',
  settingsLangZh: '中文',
  settingsLangEn: 'English',
  settingsAiSection: 'AI 服务',
  settingsProvider: 'AI Provider',
  settingsOllamaUrl: 'Ollama 地址',
  settingsOllamaModel: 'Ollama 模型',
  settingsAnthropicKey: 'Anthropic API Key',
  settingsOpenaiKey: 'OpenAI API Key',
  settingsSaved: '设置已保存',
  settingsKeyPlaceholder: '留空表示不修改',
}

const en: Dict = {
  // Common
  loading: 'Loading...',
  save: 'Save',
  saving: 'Saving...',
  cancel: 'Cancel',
  edit: 'Edit',
  copy: 'Copy',
  copied: 'Copied',
  send: 'Send',
  back: 'Back',
  today: 'Today',
  daysAgo: '{n} days ago',
  notFilled: 'Not set',
  error: 'Something went wrong, please retry',

  // Nav
  navJobs: 'Jobs',
  navResume: 'My Resumes',
  navProfile: 'Profile',
  navAgent: 'AI Agent',
  navApplications: 'Applications',
  navMessages: 'Messages',
  navFeedback: 'Feedback',
  navSettings: 'Settings',
  aiProviderLabel: 'AI Provider',

  // Jobs
  jobsTitle: 'Recommended Jobs',
  jobsSubtitle: 'Smart matches based on your resume',
  jobsSearchPlaceholder: 'Search title, company, skills...',
  srcAll: 'All',
  srcSmart: 'For You',
  srcLinkedin: 'LinkedIn',
  srcExternal: 'External',
  jobsCount: '{n} jobs',
  noJobs: 'No matching jobs found',
  addJobUrl: '+ Add Job',
  addJobUrlTitle: 'Add Job by URL',
  addJobUrlDesc: 'Paste a job posting URL and AI will extract its key requirements',
  addJobUrlPlaceholder: 'https://example.com/jobs/...',
  analyzing: 'Analyzing...',
  addJobUrlBtn: 'Analyze & Add',
  addJobFailed: 'Analysis failed. Please check the URL and retry.',

  // JobCard
  applyBtn: 'AI Apply',
  appliedBtn: 'Applied',
  applyingBtn: 'Applying...',
  salaryNA: 'Salary not specified',
  remoteTag: 'Remote',

  // Job detail
  backToList: 'Back to list',
  jobNotFound: 'Job not found',
  jobDescription: 'Description',
  jobRequirements: 'Requirements',
  jobSkills: 'Required Skills',
  applyMarked: '✓ Marked as applied',
  applyOneClick: 'AI 1-Click Apply',
  openOriginal: 'View original posting',

  // Resume list
  resumeTitle: 'My Resumes',
  resumeSubtitle: 'Upload a resume for smart job matching and AI analysis',
  uploadResume: '+ Upload Resume',
  noResumeTitle: 'No resume uploaded yet',
  noResumeDesc: 'Upload a resume and AI will analyze it and match the best jobs for you',
  uploadNow: 'Upload Now',
  targetRole: 'Target Role',
  viewDetail: 'View Details',
  visualAnalysis: 'Visual Analysis',
  scoreOverall: 'Overall',
  scoreCompleteness: 'Complete',
  scoreKeywords: 'Keywords',
  statusReady: 'Parsed',
  statusProcessing: 'Processing',
  statusError: 'Error',

  // Resume detail
  resumeNotFound: 'Resume not found',
  resumeDetailTitle: 'Resume Details',
  resumeScoreSection: 'Resume Score',
  resumeScoreOutOf: 'Overall Score / 100',
  scoreQuantification: 'Quantification',
  scoreKeywordCoverage: 'Keyword Coverage',
  scoreFormat: 'Formatting',
  resumeBasicInfo: 'Basic Info',
  resumeSkillTags: 'Skills',
  resumeEducation: 'Education',
  resumeExperience: 'Work / Internship Experience',
  presentLabel: 'Present',

  // Visualization
  vizTitle: 'Resume Visualization',
  vizSubtitle: 'A visual view of your experience, skill structure and career path',
  vizLoadFailed: 'Failed to load visualization data',
  vizNoData: 'No data',
  vizEmpty: 'No visualization data yet. Make sure the resume was parsed successfully.',
  vizTimeline: 'Experience Timeline',
  vizSkillFreq: 'Skill Usage Frequency',
  vizSkillMatrix: 'Skill Level Matrix',
  vizSkillCol: 'Skill',
  vizExpTreemap: 'Experience Distribution',
  vizMonths: 'mo',
  vizDuration: 'Duration',
  catEducation: 'Education',
  catInternship: 'Internship',
  catWork: 'Work',

  // Resume upload
  uploadTitle: 'Upload Resume',
  uploadSubtitle: 'PDF / DOCX supported. AI will extract key information automatically',
  uploadDrop: 'Drag a file here, or click to choose',
  uploadTargetRoleLabel: 'Target Role (optional)',
  uploadTargetRolePlaceholder: 'e.g. Data Analyst, Frontend Engineer',
  uploadBtn: 'Upload & Parse',
  uploading: 'Parsing...',
  uploadFailed: 'Upload failed, please retry',

  // Applications
  appsTitle: 'Applications',
  appsSubtitle: 'Track the progress of all your applications',
  statTotal: 'Total',
  statInterview: 'Interviewing',
  statOffer: 'Offers',
  noAppsTitle: 'No applications yet',
  noAppsDesc: 'Click "AI Apply" on a job to start your search',
  browseJobs: 'Browse Jobs',
  appliedSuffix: 'applied',
  statusApplied: 'Applied',
  statusInterview: 'Interviewing',
  statusOffer: 'Offer',
  statusRejected: 'Rejected',

  // Profile
  profileTitle: 'Profile',
  fieldName: 'Name',
  fieldEmail: 'Email',
  fieldPhone: 'Phone',
  fieldLocation: 'Location',
  fieldLinkedin: 'LinkedIn',
  fieldTargetRole: 'Target Role',
  fieldTargetLocation: 'Target Location',
  fieldBio: 'Bio',

  // Agent
  agentTitle: 'AI Career Assistant',
  agentSubtitle: 'Personalized advice based on your resume',
  agentTabChat: 'Chat',
  agentTabAutofill: 'Autofill',
  noResumeOption: 'No resume',
  agentWelcome:
    "Hi! I'm your JobPilot AI assistant 🚀\n\nI can help you:\n• Analyze and improve your resume\n• Explain job match reasons\n• Generate interview practice questions\n• Build a weekly job-search action plan\n\nHow can I help?",
  agentInputPlaceholder: 'Type a question, or pick a quick prompt above...',
  agentUnavailable: 'Sorry, the AI service is temporarily unavailable. Please retry later.',
  quickPrompt1: 'Analyze the weaknesses of my resume',
  quickPrompt2: 'Recommend job types that fit my skills',
  quickPrompt3: 'Build my job-search action plan for this week',
  quickPrompt4: 'Give me some common interview questions',

  // Autofill
  autofillTitle: 'Application Autofill',
  autofillDesc: 'Paste a company application page URL (Workday / Greenhouse, etc.). AI parses the form and drafts answers from your profile and resume',
  autofillUrlPlaceholder: 'https://company.workday.com/careers/apply/...',
  autofillResumeLabel: 'Use resume',
  autofillBtn: 'Parse & Generate',
  autofillRunning: 'Parsing form...',
  autofillFailed: 'Failed to parse. Make sure the link is publicly accessible.',
  autofillFieldCol: 'Form Field',
  autofillValueCol: 'Suggested Value',
  autofillEmpty: 'No form fields detected on this page. Some sites (e.g. Workday behind login) require opening the actual application form first.',
  autofillBookmarklet: 'Autofill Bookmarklet',
  autofillBookmarkletTip: 'Drag the button below to your bookmarks bar, then click it on the application page to autofill the form',
  autofillCopyAll: 'Copy All',

  // Messages
  messagesTitle: 'Messages',
  messagesSubtitle: 'System notifications and job-search reminders',
  noMessages: 'No messages',
  markRead: 'Mark read',
  markAllRead: 'Mark all read',

  // Feedback
  feedbackTitle: 'Feedback',
  feedbackSubtitle: 'Tell us what you think and help JobPilot improve',
  feedbackCategory: 'Category',
  feedbackCatSuggestion: 'Suggestion',
  feedbackCatBug: 'Bug Report',
  feedbackCatOther: 'Other',
  feedbackPlaceholder: 'Write your feedback...',
  feedbackSubmit: 'Submit',
  feedbackThanks: 'Thanks for your feedback!',

  // Settings
  settingsTitle: 'Settings',
  settingsSubtitle: 'Language, AI model and service configuration',
  settingsLanguage: 'Language',
  settingsLangZh: '中文',
  settingsLangEn: 'English',
  settingsAiSection: 'AI Service',
  settingsProvider: 'AI Provider',
  settingsOllamaUrl: 'Ollama URL',
  settingsOllamaModel: 'Ollama Model',
  settingsAnthropicKey: 'Anthropic API Key',
  settingsOpenaiKey: 'OpenAI API Key',
  settingsSaved: 'Settings saved',
  settingsKeyPlaceholder: 'Leave blank to keep unchanged',
}

const dictionaries: Record<Lang, Dict> = { zh, en }

interface I18nContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: string, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'zh',
  setLang: () => {},
  t: key => key,
})

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('zh')

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh' || saved === 'en') setLangState(saved)
  }, [])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    localStorage.setItem(STORAGE_KEY, next)
    document.documentElement.lang = next
  }, [])

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let text = dictionaries[lang][key] ?? dictionaries.zh[key] ?? key
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replace(`{${name}}`, String(value))
        }
      }
      return text
    },
    [lang],
  )

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
