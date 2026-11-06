export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface Booking {
  id?: string;
  userId: string;
  userName: string;
  userEmail: string;
  tripId: string;
  origin: string;
  destination: string;
  date: string;
  seatNumber: string;
  price: number;
  createdAt: string;
  status: 'pending' | 'confirmed' | 'cancelled';
}

export interface Vehicle {
  id?: string;
  name: string;
  type: 'bus' | 'car' | 'van';
  licensePlate: string;
  capacity: number;
  status: 'active' | 'maintenance' | 'inactive';
}

export interface Trip {
  id?: string;
  vehicleId: string;
  vehicleName: string;
  origin: string;
  destination: string;
  departureTime: string;
  price: number;
  availableSeats: string[];
  bookedSeats: string[];
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
}
