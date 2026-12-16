import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Button, List, Popover, Space, Spin, Typography, message } from 'antd'
import { BellOutlined } from '@ant-design/icons'
import { notificationService } from '@/services/notifications'
import { usePermission } from '@/hooks/usePermission'
import { formatDate } from '@/utils/format'
import type { AdminNotification } from '@/types/notification'

const { Text } = Typography

const POLL_INTERVAL_MS = 60_000

export default function NotificationBell() {
  const navigate = useNavigate()
  const canManageTickets = usePermission('user:list')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState<AdminNotification[]>([])

  const refreshUnread = useCallback(async () => {
    try {
      const data = await notificationService.unreadCount()
      setUnread(data.count)
    } catch {
      // 顶栏轮询失败不打断当前页面操作。
    }
  }, [])

  useEffect(() => {
    void refreshUnread()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshUnread()
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [refreshUnread])

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const data = await notificationService.list({ page: 1, page_size: 20 })
      setItems(data.items)
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
    void refreshUnread()
  }, [refreshUnread])

  useEffect(() => {
    if (open) void loadNotifications()
  }, [open, loadNotifications])

  const openNotification = useCallback(async (item: AdminNotification) => {
    if (!item.read_at) {
      try {
        await notificationService.markRead(item.id)
        setItems(current => current.map(row => (
          row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row
        )))
        setUnread(current => Math.max(0, current - 1))
      } catch {
        // 标记失败不阻止跳转到工单。
      }
    }
    setOpen(false)
    if (item.ticket_id) {
      const target = canManageTickets ? '/admin/tickets' : '/admin/my-feedback'
      navigate(`${target}?ticket_id=${item.ticket_id}`)
    }
  }, [canManageTickets, navigate])

  const markAllRead = useCallback(async () => {
    if (markingAll || unread === 0) return
    setMarkingAll(true)
    try {
      await notificationService.markAllRead()
      const now = new Date().toISOString()
      setItems(current => current.map(item => ({ ...item, read_at: item.read_at ?? now })))
      setUnread(0)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败，请重试')
    } finally {
      setMarkingAll(false)
    }
  }, [markingAll, unread])

  const content = (
    <div style={{ width: 380, maxHeight: 440, overflow: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text strong>站内通知</Text>
        <Button
          type="link"
          size="small"
          disabled={unread === 0}
          loading={markingAll}
          onClick={() => void markAllRead()}
        >
          全部标为已读
        </Button>
      </div>
      {loading && items.length === 0 ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
          <Spin />
        </div>
      ) : (
        <List
          dataSource={items}
          locale={{ emptyText: '暂无通知' }}
          renderItem={item => (
            <List.Item
              key={item.id}
              onClick={() => void openNotification(item)}
              style={{ cursor: 'pointer', padding: '8px 4px', opacity: item.read_at ? 0.6 : 1 }}
            >
              <List.Item.Meta
                title={(
                  <Space size={6}>
                    {!item.read_at && <Badge status="processing" />}
                    <Text strong={!item.read_at}>{item.title}</Text>
                  </Space>
                )}
                description={(
                  <Space direction="vertical" size={2}>
                    {item.content && (
                      <Text type="secondary" style={{ whiteSpace: 'normal' }}>
                        {item.content}
                      </Text>
                    )}
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {formatDate(item.created_at)}
                    </Text>
                  </Space>
                )}
              />
            </List.Item>
          )}
        />
      )}
    </div>
  )

  return (
    <Popover
      content={content}
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomRight"
    >
      <Badge count={unread} size="small" overflowCount={99}>
        <Button type="text" icon={<BellOutlined />} aria-label="站内通知" />
      </Badge>
    </Popover>
  )
}
