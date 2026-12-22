import { useCallback, useEffect, useState } from 'react'
import { Button, Form, Input, Modal, Space, Tag, message } from 'antd'
import { ImageUpload } from '@/components/ImageUpload'
import {
  consultationGroupService,
  type ConsultationGroupConfig,
} from '@/services/consultationGroup'
import { formatDate } from '@/utils/format'

interface ConsultationGroupDialogProps {
  open: boolean
  planId: number | null
  batchName: string
  onClose: () => void
  onChanged?: () => void
}

interface FormValues {
  qrcode_url?: string
  join_instructions?: string
}

const STATUS_META: Record<string, { text: string; color: string }> = {
  configured: { text: '已配置', color: 'success' },
  not_configured: { text: '未配置', color: 'default' },
}

export function ConsultationGroupDialog({
  open,
  planId,
  batchName,
  onClose,
  onChanged,
}: ConsultationGroupDialogProps) {
  const [form] = Form.useForm<FormValues>()
  const [config, setConfig] = useState<ConsultationGroupConfig | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)

  const load = useCallback(async () => {
    if (!planId) return
    setLoading(true)
    try {
      const result = await consultationGroupService.get(planId)
      setConfig(result)
      setRemoving(false)
      form.setFieldsValue({
        qrcode_url: result.qrcode_url,
        join_instructions: result.join_instructions || undefined,
      })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '读取负责老师微信配置失败')
      onClose()
    } finally {
      setLoading(false)
    }
  }, [form, onClose, planId])

  useEffect(() => {
    if (open) void load()
  }, [load, open])

  const save = async () => {
    if (!planId || !config) return
    const values = removing
      ? { qrcode_url: undefined, join_instructions: undefined }
      : await form.validateFields()
    if (!removing && !values.qrcode_url) {
      message.warning('请上传负责老师微信二维码')
      return
    }

    setSaving(true)
    try {
      const result = await consultationGroupService.update(planId, {
        qrcode_url: removing ? null : values.qrcode_url,
        join_instructions: removing ? null : values.join_instructions?.trim() || null,
        version: config.version,
      })
      message.success(removing ? '负责老师微信配置已移除' : '负责老师微信配置已保存')
      setConfig(result)
      setRemoving(false)
      form.setFieldsValue({
        qrcode_url: result.qrcode_url,
        join_instructions: result.join_instructions || undefined,
      })
      onChanged?.()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '负责老师微信配置保存失败')
      if (String(error).includes('已更新')) await load()
    } finally {
      setSaving(false)
    }
  }

  const status = config?.status || 'not_configured'
  const statusMeta = STATUS_META[status]

  return (
    <Modal
      title={`负责老师微信 · ${batchName}`}
      open={open}
      width={620}
      confirmLoading={saving}
      okText={removing ? '确认移除' : '保存配置'}
      onOk={save}
      onCancel={onClose}
      destroyOnClose
    >
      <Space direction='vertical' style={{ width: '100%' }} size={16}>
        <Space wrap>
          <Tag color={statusMeta.color}>{statusMeta.text}</Tag>
          {config?.updated_at && (
            <span style={{ color: '#8c8c8c', fontSize: 12 }}>
              最近更新：{formatDate(config.updated_at)}
            </span>
          )}
        </Space>

        <Form form={form} layout='vertical' disabled={loading || removing}>
          <Form.Item
            name='qrcode_url'
            label='负责老师微信二维码'
            rules={[{ required: true, message: '请上传负责老师微信二维码' }]}
            extra='上传负责老师个人微信二维码（非群二维码）；建议正方形并保留白色留边；已报名且符合条件的用户可见'
          >
            <ImageUpload
              hint={'小程序端以正方形展示\n建议 ≥ 640 × 640 px，PNG/JPG，≤ 5MB\n请上传个人微信二维码并保留白色留边'}
            />
          </Form.Item>
          <Form.Item name='join_instructions' label='说明'>
            <Input.TextArea
              rows={3}
              maxLength={1000}
              showCount
              placeholder='例如：请使用微信扫码添加负责老师，备注姓名和报名编号。'
            />
          </Form.Item>
        </Form>

        {config?.qrcode_url && (
          <Button
            danger
            type={removing ? 'primary' : 'default'}
            loading={saving && removing}
            onClick={() => setRemoving(current => !current)}
          >
            {removing ? '取消移除' : '移除负责老师微信'}
          </Button>
        )}
      </Space>
    </Modal>
  )
}
