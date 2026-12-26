export type ShareRole = 'viewer' | 'editor';
export type AccessRole = 'owner' | ShareRole;

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
}

export interface DocumentRow {
  id: string;
  title: string;
  content_html: string;
  content_text: string;
  owner_id: string;
  imported_from: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentListItem {
  id: string;
  title: string;
  content_text: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  imported_from: string | null;
  access_role: AccessRole;
  share_count: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentDetail extends DocumentListItem {
  content_html: string;
}

export interface DocumentShareItem {
  user_id: string;
  name: string;
  email: string;
  role: ShareRole;
  created_at: string;
}
