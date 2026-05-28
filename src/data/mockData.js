/** Mock shifts (teams), not individual people */
export const shifts = [
  { id: 'A', name: 'Shift A', lead: 'Mock Lead A', memberCount: 12 },
  { id: 'B', name: 'Shift B', lead: 'Mock Lead B', memberCount: 10 },
  { id: 'C', name: 'Shift C', lead: 'Mock Lead C', memberCount: 11 },
  { id: 'D', name: 'Shift D', lead: 'Mock Lead D', memberCount: 9 },
]

export const mockOvertimeRequests = [
  {
    id: 'ot-1',
    shiftId: 'A',
    date: '2026-04-05',
    hours: 4,
    reason: 'Line coverage',
    status: 'pending',
  },
  {
    id: 'ot-2',
    shiftId: 'B',
    date: '2026-04-06',
    hours: 2,
    reason: 'Handover extension',
    status: 'approved',
  },
  {
    id: 'ot-3',
    shiftId: 'C',
    date: '2026-04-07',
    hours: 3,
    reason: 'Emergency call',
    status: 'pending',
  },
]

export const hrNotices = [
  { id: 'n1', title: 'Policy update', date: '2026-04-01' },
  { id: 'n2', title: 'Training window', date: '2026-04-03' },
]
