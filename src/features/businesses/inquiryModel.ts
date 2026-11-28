export type BusinessInquiry = {
  id: string;
  businessId: string;
  serviceId: string;
  serviceName: string;
  message: string;
  createdAt: string;
  handledAt?: string | null;
  businessName?: string;
  senderName?: string;
  senderEmail?: string;
};
