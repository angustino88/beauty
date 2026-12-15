import { useNavigate } from 'react-router-dom'
import { confirmAction, notify } from '@/shared/notifications'
import { usePermission } from '@/features/auth/hooks/useCan'
import { useDashboard } from '../hooks/useDashboard'
import { useEditMode } from '../hooks/useEditMode'
import { Workspace } from './Workspace'

export function Screen() {
  const navigate = useNavigate()
  const canEdit = usePermission('lab_operations.manage')
  const dashboard = useDashboard()
  const { currentRoom, racks, slotAnchors, loading, error, goPrev, goNext, pinnedIds, togglePin } = dashboard
  const edit = useEditMode(dashboard)
  const rows = currentRoom?.rows ?? 0, cols = currentRoom?.cols ?? 0

  function toggleEdit() {
    if (!edit.isEditMode && !(rows > 0 && cols > 0)) {
      notify.warning('Room grid dimensions required', {
        description: 'Configure room rows and columns before editing the 3D layout.',
      })
    } else if (edit.isEditMode && edit.hasPendingMoves) {
      confirmAction({
        title: 'Discard unsaved layout changes?',
        description: 'Exiting edit mode will discard your station changes.',
        confirmText: 'Discard and exit', cancelText: 'Keep editing', variant: 'danger',
        onConfirm: edit.handleToggleEdit,
      })
    } else edit.handleToggleEdit()
  }

  return <Workspace key={currentRoom?.id} room={currentRoom?.name ?? 'No room selected'}
    location={currentRoom?.location_info?.location_string ?? undefined} rows={rows} cols={cols}
    racks={racks.filter(r => !edit.pendingDeleteIds.includes(r.id))} slots={slotAnchors}
    back={() => navigate(-1)} prev={goPrev} next={goNext}
    loading={loading} error={error} pinned={pinnedIds} togglePin={togglePin}
    edit={canEdit ? { ...edit, handleToggleEdit: toggleEdit, unplacedCount: dashboard.unplacedCount } : undefined}
  />
}
