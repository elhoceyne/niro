import { Link, useParams } from "react-router-dom";
import moment from "moment/moment";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { DetailSkeleton, SafeBoundary } from "@/Components/Resilience";
import { useOrder } from "@/hooks/useOrders.js";

export function Order() {
	const { id } = useParams();
	const { order, isLoading, reload } = useOrder(id);

	return (
		<div className="flex flex-col gap-6">
			<h4>Order Details</h4>
			<SafeBoundary title="Unable to display order details" onReset={reload}>
				{isLoading ? (
					<DetailSkeleton />
				) : (
					<>
						<div className="flex flex-row flex-wrap gap-4 bg-canvas p-4 rounded-lg shadow-lg hover:bg-surface">
							<div className="flex-1">
								Client:
								<p className="font-bold text-foreground">{order.client?.user?.firstname}</p>
							</div>
							<div className="flex-1">
								Phone Number:
								<p className="text-secondary-hover">{order.client?.user?.phone_numbers}</p>
							</div>
							<div className="flex-1">
								Total:
								<p className="font-bold text-foreground text-lg">{order.total}.00 DZD</p>
							</div>
							<div className="flex-1">
								Status:
								<p className={`font-medium ${order.status === "paid" ? "text-success-hover" : "text-danger-hover"}`}>
									{order.status}
								</p>
							</div>
							<div className="flex-1">
								Date:
								<p className="text-secondary-hover">{moment(order.created_at).format("YYYY-MMMM-DD HH:MM")}</p>
							</div>
						</div>
						<div className="grid lg:grid-cols-4 md:grid-cols-2 w-full gap-6 z-10">
							{order.products?.map((product) => (
								<div className="w-full rounded-md bg-canvas shadow-md hover:shadow-lg p-4 z-10" key={product.id}>
									<SafeBoundary variant="inline" fallback={null}>
										<ProductPhotos product={product} />
									</SafeBoundary>
									<div className="flex justify-between items-start hover:cursor-pointer my-2">
										<Link to={"/library/buy/products/" + product.id} className="flex-1">
											<p className="text-sm font-bold text-foreground overflow-hidden text-ellipsis h-[3.35em]">{product.name}</p>
										</Link>
										<p className="text-sm font-bold text-foreground-hover self-start">{product.price}.00 DA</p>
									</div>
									<div className="my-4 flex flex-wrap gap-2">
										{product.tags?.split(",").map((tag, i) => (
											<span key={i} className="w-fit rounded-lg bg-surface text-foreground border-accent p-2">
												{tag.trim()}
											</span>
										))}
									</div>
								</div>
							))}
						</div>
					</>
				)}
			</SafeBoundary>
		</div>
	);
}
