export const routes = {
  home: '/',
  about: '/about',
  management: '/about/management',
  education: {
    root: '/education',
    hacking: {
      root: '/education/hacking',
      challenges: '/education/hacking/challenges',
      challenge: (id: string) => `/education/hacking/challenges/${encodeURIComponent(id)}`,
      curriculum: '/education/hacking/curriculum',
      scoreboard: '/education/hacking/scoreboard',
      instances: '/education/hacking/instances',
    },
    algorithms: {
      root: '/education/algorithms',
      problems: '/education/algorithms/problems',
      submissions: '/education/algorithms/submissions',
      courses: '/education/algorithms/courses',
    },
    jupyter: { root: '/education/jupyter' },
  },
  community: {
    alumni: '/community/alumni',
    legacyEmployment: '/community/employment',
    root: '/community',
    board: '/community/board',
    boardPost: (boardId: string | number, postId: string | number) =>
      `/community/board/${boardId}/posts/${postId}`,
    boardPostNew: '/community/board/posts/new',
    boardPostEditor: (boardId: string | number, postId: string | number) =>
      `/community/board/${boardId}/posts/${postId}/editor`,
    info: '/community/info',
    activity: '/community/activity',
    activityGroup: (id: string) => `/community/activity?group=${encodeURIComponent(id)}`,
    activityUser: (id: string) => `/community/activity?user=${encodeURIComponent(id)}`,
    activityRecord: (id: string) => `/community/activity/records/${encodeURIComponent(id)}`,
    activityRecordNew: '/community/activity/records/new',
    activityRecordEditor: (id: string) => `/community/activity/records/${encodeURIComponent(id)}/editor`,
    infoPost: (infoId: string | number) =>
      `/community/info/posts/${infoId}`,
    infoPostNew: '/community/info/posts/new',
    infoPostEditor: (infoId: string | number) =>
      `/community/info/posts/${infoId}/editor`,
    recruit: '/community/recruit',
    recruitNotice: (recruitId: string) => `/community/recruit/notices/${recruitId}`,
    recruitNoticeNew: '/community/recruit/notices/new',
    recruitApplicationNew: (recruitId: string) =>
      `/community/recruit/applications/new?id=${encodeURIComponent(recruitId)}`,
    qna: '/community/qna',
    qnaPost: (boardId: string | number, postId: string | number) =>
      `/community/qna/${boardId}/posts/${postId}`,
    qnaPostNew: '/community/qna/posts/new',
    qnaPostEditor: (boardId: string | number, postId: string | number) =>
      `/community/qna/${boardId}/posts/${postId}/editor`,
  },
  auth: {
    verifyEmail: '/email-verification',
    passwordReset: '/password-reset',
  },
  services: {
    clubroom: '/services/clubroom',
    root: '/services',
    official: '/services/official',
    officialInstance: '/services/official/instance',
    officialDomain: '/services/official/domain',
    domain: '/services/official/domain',
    user: '/services/user',
    userDetail: (serviceId: string) => `/services/user/${serviceId}`,
  },
  archive: {
    root: '/archive',
    labs: '/archive/labs',
    agents: '/archive/agents',
    new: (category: 'labs' | 'agents') => `/archive/${category}/new`,
    detail: (category: 'labs' | 'agents', id: number) => `/archive/${category}/${id}`,
    editor: (category: 'labs' | 'agents', id: number) => `/archive/${category}/${id}/editor`,
  },
  users: {
    root: '/users',
    feedback: '/users/feedback',
    feedbackNew: '/users/feedback/new',
    feedbackDetail: (id: string | number) => `/users/feedback/${id}`,
    detail: (userId: string | number) => `/users/${userId}`,
  },
  admin: '/admin',
} as const
