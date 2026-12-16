import TicketManagement from './index'

/** 我的反馈：所有管理员可进入，只展示分配给自己的工单。 */
export default function MyFeedback() {
  return <TicketManagement mode="mine" />
}
