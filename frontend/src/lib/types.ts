export type Role = 'ADMIN' | 'MOD' | 'MEMBER';

export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  role: Role;
  isOnline?: boolean;
  lastSeenAt?: string;
  createdAt?: string;
  _count?: {
    posts: number;
    comments: number;
  };
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  color: string;
  _count?: {
    posts: number;
  };
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  _count?: {
    posts: number;
  };
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  content: string;
  authorId: string;
  categoryId: string;
  score: number;
  viewCount: number;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
  category: Category;
  tags: Tag[];
  userVote?: number;
  bookmarked?: boolean;
  _count?: {
    comments: number;
  };
  comments?: CommentItem[];
}

export interface CommentItem {
  id: string;
  content: string;
  postId: string;
  authorId: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
}

export interface ChatRoom {
  id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  type: 'PUBLIC' | 'PRIVATE' | 'DM';
  isMember?: boolean;
  memberCount?: number;
  messageCount?: number;
  lastMessage?: {
    id: string;
    content: string;
    createdAt: string;
    sender: { id: string; username: string; displayName: string };
  } | null;
  otherUser?: UserSummary | null;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  roomId: string;
  senderId: string;
  createdAt: string;
  sender: UserSummary;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId?: string | null;
  type: 'REPLY' | 'MENTION' | 'DM' | 'MODERATION' | 'SYSTEM';
  title: string;
  body: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
  actor?: UserSummary | null;
}

export interface FlagItem {
  id: string;
  reason: string;
  details?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reporterId: string;
  postId?: string | null;
  commentId?: string | null;
  reviewedById?: string | null;
  resolutionNote?: string | null;
  createdAt: string;
  reporter: { id: string; username: string; displayName: string };
  reviewedBy?: { id: string; username: string; displayName: string } | null;
  post?: {
    id: string;
    title: string;
    content: string;
    author: { id: string; username: string; displayName: string };
  } | null;
  comment?: {
    id: string;
    content: string;
    postId: string;
    author: { id: string; username: string; displayName: string };
  } | null;
}

export interface DashboardOverview {
  stats: {
    membersCount: number;
    postsCount: number;
    commentsCount: number;
    roomsCount: number;
    onlineCount: number;
  };
  recentDiscussions: Post[];
  popularPosts: Post[];
  categories: Category[];
  trendingTags: Tag[];
  activeMembers: UserSummary[];
}