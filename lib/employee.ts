export interface Employee {
  staffId: string;
  name: string;
  email: string;
  phone: string | null;
  gender: string | null;
  departmentName: string;
  stationName: string | null;
  status: string | null;
  avatar: string | null;
  qrToken: string | null;
  dateAdded: Date;
  updatedAt: Date | null;
}
