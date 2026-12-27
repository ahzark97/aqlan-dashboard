import { Bike, Car, CircleParking, Motorbike, Truck } from "lucide-react";

// A picture for a kind of vehicle, picked by its name: owners make their own kinds.
export function VehicleIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = /motor|vespa|scooter|skuter|ojek/i.test(kind) ? Motorbike : /truk|truck|pick ?up|\bbox\b/i.test(kind) ? Truck : /mobil|\bcar\b|van/i.test(kind) ? Car : /sepeda|bike|bicycle/i.test(kind) ? Bike : CircleParking;
  return <Icon aria-hidden="true" className={className} />;
}
