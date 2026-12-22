import { useState } from 'react';
import { toast } from 'sonner';

import type { NotificationSettings, User } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/features/auth/auth-context';
import { errorMessage } from '@/lib/api-error';

import {
  useNotificationSettings,
  useProfile,
  useSendTestMail,
  useUpdateNotificationSettings,
  useUpdateProfile,
} from './settings-queries';

/** The time zones a browser knows about. */
function timeZones(): string[] {
  try {
    const values = Intl.supportedValuesOf('timeZone');
    return values.length > 0 ? values : ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London'];
  } catch {
    return ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London'];
  }
}

function ProfileForm({ profile }: { profile: User }) {
  const { refreshUser } = useAuth();
  const update = useUpdateProfile();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [error, setError] = useState<string>();

  const save = () => {
    setError(undefined);
    update.mutate(
      { displayName: displayName.trim(), timezone },
      {
        onSuccess: async () => {
          await refreshUser();
          toast.success('资料已保存');
        },
        onError: (cause) => setError(errorMessage(cause)),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">资料</CardTitle>
        <CardDescription>时区决定了“今天”的边界，统计和提醒都按它算。</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="displayName">昵称</Label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="timezone">时区</Label>
          <Select value={timezone} onValueChange={(value) => setTimezone(value ?? '')}>
            <SelectTrigger id="timezone" className="w-full">
              <SelectValue placeholder="选择时区" />
            </SelectTrigger>
            <SelectContent>
              {timeZones().map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <p className="text-xs text-muted-foreground">邮箱：{profile.email}</p>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div>
          <Button onClick={save} disabled={update.isPending}>
            {update.isPending ? '保存中…' : '保存资料'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ProfileCard() {
  const profile = useProfile();

  if (profile.isPending) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (profile.isError) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-destructive">
          {errorMessage(profile.error)}
        </CardContent>
      </Card>
    );
  }

  return <ProfileForm profile={profile.data} />;
}

function ReminderForm({ settings }: { settings: NotificationSettings }) {
  const update = useUpdateNotificationSettings();
  const sendTest = useSendTestMail();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [email, setEmail] = useState(settings.email);
  const [notifyAt, setNotifyAt] = useState(settings.notifyAt);
  const [error, setError] = useState<string>();

  const save = () => {
    setError(undefined);
    update.mutate(
      { enabled, email: email.trim(), notifyAt },
      {
        onSuccess: () => toast.success('提醒设置已保存'),
        onError: (cause) => setError(errorMessage(cause)),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">每日提醒</CardTitle>
        <CardDescription>每天在指定时间发一封邮件，说有多少卡片到期了。</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 text-sm">
          <Label htmlFor="reminder-enabled">开启每日提醒</Label>
          <Switch
            id="reminder-enabled"
            checked={enabled}
            onCheckedChange={(checked) => setEnabled(checked)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email">收信地址</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="notifyAt">提醒时间</Label>
          <Input
            id="notifyAt"
            type="time"
            value={notifyAt}
            onChange={(event) => setNotifyAt(event.target.value)}
            className="w-40"
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={update.isPending}>
            {update.isPending ? '保存中…' : '保存设置'}
          </Button>
          <Button
            variant="outline"
            disabled={sendTest.isPending}
            onClick={() =>
              sendTest.mutate(undefined, {
                onSuccess: (answer) => toast.success(`测试邮件已发到 ${answer.to}`),
                onError: (cause) => toast.error(errorMessage(cause)),
              })
            }
          >
            {sendTest.isPending ? '发送中…' : '发送测试邮件'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ReminderCard() {
  const settings = useNotificationSettings();

  if (settings.isPending) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (settings.isError) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-destructive">
          {errorMessage(settings.error)}
        </CardContent>
      </Card>
    );
  }

  return <ReminderForm settings={settings.data} />;
}

export function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">设置</h1>
        <p className="text-sm text-muted-foreground">账号资料和每日提醒</p>
      </div>

      <ProfileCard />
      <ReminderCard />
    </div>
  );
}
